import React, { useEffect, useState } from "react";

// Single-file React component (default export) for a minimalist + Gen-Z colorful frontend
// TailwindCSS utility classes are used directly (no imports). Uses framer-motion & lucide-react.
// Features:
// - Add YouTube video by URL
// - Parse video ID and show thumbnail
// - Add multiple timestamps (minutes, seconds, notes)
// - Collapse/expand each video
// - Persist data to localStorage
// - Export / import JSON
// - Lightweight validation and accessibility-friendly labels
// Fix: Robust clipboard copy with a safe fallback for restricted environments.

import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, ChevronUp, Plus, Trash2, Download, Upload } from "lucide-react";

const STORAGE_KEY = "yt_timestamp_voice_notes_v1";

function parseYouTubeId(url) {
  if (!url) return null;
  // common patterns
  const patterns = [
    /(?:https?:\/\/)?(?:www\.)?youtu\.be\/([-_0-9A-Za-z]{11})/, // youtu.be/ID
    /(?:https?:\/\/)?(?:www\.)?youtube\.com\/watch\?v=([-_0-9A-Za-z]{11})/, // youtube.com/watch?v=ID
    /(?:https?:\/)?(?:www\.)?youtube\.com\/embed\/([-_0-9A-Za-z]{11})/, // embed/ID
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  // fallback: try to extract v=... param
  try {
    const u = new URL(url);
    return u.searchParams.get("v");
  } catch (e) {
    return null;
  }
}

function buildThumbnailUrl(videoId) {
  if (!videoId) return "";
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

function formatTime(min, sec) {
  const m = String(Math.max(0, Number(min) || 0)).padStart(2, "0");
  const s = String(Math.max(0, Number(sec) || 0)).padStart(2, "0");
  return `${m}:${s}`;
}

export default function YouTubeTimestampsApp() {
  const [videos, setVideos] = useState([]);
  const [urlInput, setUrlInput] = useState("");
  const [titleInput, setTitleInput] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setVideos(JSON.parse(raw));
    } catch (e) {
      console.error("Failed to load storage", e);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(videos));
    } catch (e) {
      console.error("Failed to save storage", e);
    }
  }, [videos]);

  function addVideoFromUrl() {
    setError("");
    const id = parseYouTubeId(urlInput.trim());
    if (!id) {
      setError("Please enter a valid YouTube URL.");
      return;
    }
    // If already present, open it
    const exists = videos.find((v) => v.videoId === id);
    if (exists) {
      setError("Video already added — try adding timestamps to it.");
      return;
    }
    const newVideo = {
      id: Date.now().toString(36),
      videoId: id,
      url: urlInput.trim(),
      title: titleInput.trim() || "Untitled video",
      collapsed: false,
      timestamps: [],
    };
    setVideos((s) => [newVideo, ...s]);
    setUrlInput("");
    setTitleInput("");
  }

  function removeVideo(id) {
    if (!confirm("Delete this video and all its timestamps?")) return;
    setVideos((s) => s.filter((v) => v.id !== id));
  }

  function toggleCollapse(id) {
    setVideos((s) => s.map((v) => (v.id === id ? { ...v, collapsed: !v.collapsed } : v)));
  }

  function addTimestamp(videoId, min, sec, note) {
    setVideos((s) =>
      s.map((v) =>
        v.id === videoId
          ? {
              ...v,
              timestamps: [
                ...v.timestamps,
                {
                  id: Date.now().toString(36),
                  min: Number(min) || 0,
                  sec: Number(sec) || 0,
                  note: (note || "").trim(),
                },
              ],
            }
          : v
      )
    );
  }

  function removeTimestamp(videoId, tsId) {
    setVideos((s) => s.map((v) => (v.id === videoId ? { ...v, timestamps: v.timestamps.filter((t) => t.id !== tsId) } : v)));
  }

  function updateTimestamp(videoId, tsId, fields) {
    setVideos((s) =>
      s.map((v) =>
        v.id === videoId
          ? { ...v, timestamps: v.timestamps.map((t) => (t.id === tsId ? { ...t, ...fields } : t)) }
          : v
      )
    );
  }

  function exportJSON() {
    const data = JSON.stringify(videos, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "yt_timestamps_export.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function importJSON(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (!Array.isArray(data)) throw new Error("Invalid format");
        // Basic validation and sanitize
        const cleaned = data
          .map((v) => ({
            id: v.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            videoId: v.videoId || parseYouTubeId(v.url || "") || null,
            url: v.url || (v.videoId ? `https://youtu.be/${v.videoId}` : ""),
            title: v.title || "Imported video",
            collapsed: !!v.collapsed,
            timestamps: Array.isArray(v.timestamps)
              ? v.timestamps.map((t) => ({ id: t.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 5), min: Number(t.min) || 0, sec: Number(t.sec) || 0, note: t.note || "" }))
              : [],
          }))
          .filter((v) => v.videoId);
        if (cleaned.length === 0) throw new Error("No valid youtube video entries found in the file.");
        setVideos((s) => [...cleaned, ...s]);
      } catch (err) {
        alert("Failed to import: " + err.message);
      }
    };
    reader.readAsText(file);
  }

  // Robust clipboard copy helper with fallback for restricted environments
  async function copyToClipboardFallback(text) {
    try {
      // Create a temporary textarea to select and copy from
      const textarea = document.createElement("textarea");
      textarea.value = text;
      // Avoid showing the textarea visually
      textarea.setAttribute("readonly", "");
      textarea.style.position = "absolute";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      textarea.setSelectionRange(0, textarea.value.length);
      const successful = document.execCommand("copy");
      document.body.removeChild(textarea);
      return successful;
    } catch (e) {
      return false;
    }
  }

  async function handleCopy(video, t) {
    // Prefer an explicit short youtu.be link with a t parameter (seconds)
    const totalSeconds = (Number(t.min) || 0) * 60 + (Number(t.sec) || 0);
    const link = `https://youtu.be/${video.videoId}?t=${totalSeconds}`;

    // Try Clipboard API first (must be invoked from a user gesture — here it's called from a click handler)
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(link);
        // success
        alert("Copied to clipboard: " + link);
        return;
      }
    } catch (err) {
      // fall through to fallback
      console.warn("Clipboard API unavailable or blocked; using fallback. Error:", err);
    }

    // Fallback: try document.execCommand copy
    const ok = await copyToClipboardFallback(link);
    if (ok) {
      alert("Copied to clipboard (fallback): " + link);
      return;
    }

    // Last resort: show a prompt so user can manually copy
    // This is better than silently failing in restricted environments.
    window.prompt("Copy the link below (Ctrl+C / Cmd+C):", link);
  }

  // --- small child components ---
  function VideoCard({ video }) {
    const thumbnail = buildThumbnailUrl(video.videoId);
    const [min, setMin] = useState(0);
    const [sec, setSec] = useState(0);
    const [note, setNote] = useState("");

    return (
      <motion.li layout className="bg-white/60 backdrop-blur-sm rounded-2xl p-4 shadow-sm">
        <div className="flex items-start gap-4">
          <img src={thumbnail} alt={`Thumbnail of ${video.title}`} className="w-28 h-16 rounded-md object-cover flex-shrink-0 border-2 border-transparent hover:border-white/40" />
          <div className="flex-1">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold tracking-tight">{video.title}</h3>
                <p className="text-xs opacity-80 break-words max-w-lg">{video.url}</p>
                <p className="text-xs text-slate-500 mt-1">{video.timestamps.length} timestamp{video.timestamps.length !== 1 ? "s" : ""}</p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => toggleCollapse(video.id)} aria-expanded={!video.collapsed} className="p-2 rounded-xl ring-1 ring-white/10 hover:ring-white/30">
                  {video.collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
                </button>
                <button onClick={() => removeVideo(video.id)} title="Delete video" className="p-2 rounded-xl ring-1 ring-white/10 hover:ring-red-300/40">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>

            <AnimatePresence>
              {!video.collapsed && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-3">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      addTimestamp(video.id, min, sec, note);
                      setMin(0);
                      setSec(0);
                      setNote("");
                    }}
                    className="grid grid-cols-12 gap-2 items-end"
                  >
                    <label className="sr-only">Minutes</label>
                    <input type="number" min="0" value={min} onChange={(e) => setMin(e.target.value)} className="col-span-2 p-2 rounded-lg outline-none ring-1 ring-white/10" aria-label="minutes" placeholder="min" />
                    <label className="sr-only">Seconds</label>
                    <input type="number" min="0" max="59" value={sec} onChange={(e) => setSec(e.target.value)} className="col-span-2 p-2 rounded-lg outline-none ring-1 ring-white/10" aria-label="seconds" placeholder="sec" />
                    <label className="sr-only">Note</label>
                    <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="quick note (what's at this time)" className="col-span-6 p-2 rounded-lg outline-none ring-1 ring-white/10" aria-label="note" />
                    <button type="submit" className="col-span-2 flex items-center justify-center gap-2 py-2 rounded-lg bg-gradient-to-r from-pink-400 to-violet-500 text-white font-semibold">
                      <Plus size={14} /> Add
                    </button>
                  </form>

                  <ul className="mt-3 space-y-2">
                    {video.timestamps.map((t) => (
                      <li key={t.id} className="flex items-center justify-between gap-3 p-2 rounded-md bg-white/50">
                        <div>
                          <div className="text-sm font-medium">{formatTime(t.min, t.sec)}</div>
                          <div className="text-xs text-slate-600">{t.note}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleCopy(video, t)}
                            title="Copy timestamp link"
                            className="p-2 rounded-md ring-1 ring-white/10"
                          >
                            Copy
                          </button>
                          <button onClick={() => removeTimestamp(video.id, t.id)} title="Delete timestamp" className="p-2 rounded-md ring-1 ring-white/10">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.li>
    );
  }

  return (
    <div className="min-h-screen p-6 bg-gradient-to-b from-pink-50 via-white to-violet-50 text-slate-900">
      <main className="max-w-4xl mx-auto">
        <header className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Timestamp Vault</h1>
            <p className="text-sm opacity-80">Save and organize YouTube timestamps — clean & colorful.</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={exportJSON} title="Export" className="px-3 py-2 rounded-xl ring-1 ring-white/10 flex items-center gap-2">
              <Download size={16} /> Export
            </button>
            <label className="px-3 py-2 rounded-xl ring-1 ring-white/10 cursor-pointer flex items-center gap-2">
              <Upload size={16} /> Import
              <input type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files && importJSON(e.target.files[0])} />
            </label>
            <button
              onClick={() => {
                localStorage.removeItem(STORAGE_KEY);
                setVideos([]);
              }}
              title="Clear all"
              className="px-3 py-2 rounded-xl ring-1 ring-white/10"
            >
              Clear
            </button>
          </div>
        </header>

        <section className="mb-6 bg-gradient-to-r from-white/80 to-white/60 p-4 rounded-3xl shadow-md">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addVideoFromUrl();
            }}
            className="grid grid-cols-12 gap-3 items-end"
          >
            <div className="col-span-12 sm:col-span-5">
              <label className="text-xs font-medium">YouTube URL</label>
              <input value={urlInput} onChange={(e) => setUrlInput(e.target.value)} placeholder="https://youtube.com/watch?v=... or youtu.be/..." className="mt-1 w-full p-2 rounded-xl ring-1 ring-white/10" />
            </div>
            <div className="col-span-12 sm:col-span-4">
              <label className="text-xs font-medium">Title (optional)</label>
              <input value={titleInput} onChange={(e) => setTitleInput(e.target.value)} placeholder="Human friendly title" className="mt-1 w-full p-2 rounded-xl ring-1 ring-white/10" />
            </div>
            <div className="col-span-12 sm:col-span-3 flex gap-2">
              <button type="submit" className="flex-1 py-2 rounded-xl bg-gradient-to-r from-green-400 to-cyan-400 text-white font-semibold flex items-center justify-center gap-2">
                <Plus size={16} /> Add Video
              </button>
              <button type="button" onClick={() => { setUrlInput(""); setTitleInput(""); }} className="px-3 py-2 rounded-xl ring-1 ring-white/10">
                Reset
              </button>
            </div>
            {error && <p className="text-sm text-red-600 col-span-12">{error}</p>}
          </form>
          <p className="mt-3 text-xs opacity-70">Tip: Paste a YouTube link, optionally add a friendly title, then click Add. Click a video to expand and add timestamps.</p>
        </section>

        <section>
          <ul className="space-y-3">
            {videos.length === 0 && (
              <li className="p-6 rounded-2xl bg-white/60 text-center">No videos yet — add one from the form above.</li>
            )}
            {videos.map((v) => (
              <VideoCard key={v.id} video={v} />
            ))}
          </ul>
        </section>

        <footer className="mt-10 text-center text-xs opacity-70">Made with ❤️ Minimal aesthetic • Export/Import via JSON • Local only (no servers)</footer>
      </main>
    </div>
  );
}
