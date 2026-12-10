import React, { useState } from 'react';
import { Columns2, ExternalLink, Link2, Play, Plus, Trash2 } from 'lucide-react';
import { addResourceLink, removeResourceLink, useResourceLinks, type ResourceLinkScope } from '../utils/courseLinks';

export interface SplitYouTubeTarget {
  title: string;
  youtubeId: string;
}

interface ResourceLinksProps {
  scope: ResourceLinkScope;
  onWatchBeside?: (video: SplitYouTubeTarget) => void;
  compact?: boolean;
}

const field =
  'min-h-[44px] px-3 rounded-lg border border-zinc-300 dark:border-zinc-600 bg-surface-light dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-blue-500';

/**
 * Links & YouTube lecture videos section for Courses, Notes, and Tasks.
 * YouTube videos use privacy-enhanced youtube-nocookie.com click-to-play embeds so zero external iframe loads until tapped.
 */
export const ResourceLinks: React.FC<ResourceLinksProps> = ({ scope, onWatchBeside, compact = false }) => {
  const links = useResourceLinks(scope);
  const [adding, setAdding] = useState(false);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      addResourceLink({ ...scope, url, title });
      setUrl('');
      setTitle('');
      setAdding(false);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-2.5">
      {links.length > 0 && (
        <ul className="space-y-2">
          {links.map((item) => {
            const isPlaying = playingId === item.id;
            return (
              <li
                key={item.id}
                className="rounded-xl border border-zinc-200/90 dark:border-zinc-800 bg-surface-light dark:bg-zinc-900/50 p-2.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {item.youtubeId ? (
                      <button
                        type="button"
                        onClick={() => setPlayingId(isPlaying ? null : item.id)}
                        aria-label={isPlaying ? `Hide video ${item.title}` : `Play video ${item.title}`}
                        title={isPlaying ? 'Hide video player' : 'Play video'}
                        className="relative h-11 w-16 shrink-0 overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-900 flex items-center justify-center cursor-pointer"
                      >
                        <img
                          src={`https://i.ytimg.com/vi/${item.youtubeId}/mqdefault.jpg`}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover opacity-85"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                          <Play className="h-4 w-4 text-white fill-white" aria-hidden="true" />
                        </span>
                      </button>
                    ) : (
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
                        <Link2 className="h-4 w-4" aria-hidden="true" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sm font-medium text-zinc-900 dark:text-zinc-100 hover:text-blue-700 dark:hover:text-blue-300 underline-offset-2 hover:underline break-words"
                      >
                        <span className="truncate max-w-[18rem] sm:max-w-md">{item.title}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-zinc-500" aria-hidden="true" />
                      </a>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{item.url}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {item.youtubeId && (
                      <button
                        type="button"
                        onClick={() => setPlayingId(isPlaying ? null : item.id)}
                        className="min-h-[44px] px-2.5 rounded-lg text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer"
                      >
                        {isPlaying ? 'Close player' : 'Watch'}
                      </button>
                    )}
                    {item.youtubeId && onWatchBeside && (
                      <button
                        type="button"
                        onClick={() => {
                          setPlayingId(null);
                          onWatchBeside({ title: item.title, youtubeId: item.youtubeId! });
                        }}
                        className="hidden lg:inline-flex items-center gap-1 min-h-[44px] px-2.5 rounded-lg text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer"
                      >
                        <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Beside note</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeResourceLink(item.id)}
                      aria-label={`Remove link ${item.title}`}
                      title={`Remove link ${item.title}`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {item.youtubeId && isPlaying && (
                  <div className="aspect-video w-full max-w-2xl overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800 bg-black">
                    <iframe
                      title={item.title}
                      src={`https://www.youtube-nocookie.com/embed/${item.youtubeId}?autoplay=1&rel=0`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="h-full w-full"
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {adding ? (
        <form onSubmit={handleAdd} className="space-y-2 rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 bg-zinc-50/70 dark:bg-zinc-900/40">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label htmlFor="resource-link-url" className="sr-only">
                Link or YouTube address
              </label>
              <input
                id="resource-link-url"
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://youtube.com/watch?v=… or web link"
                className={`${field} w-full`}
                autoFocus
              />
            </div>
            <div>
              <label htmlFor="resource-link-title" className="sr-only">
                Title (optional)
              </label>
              <input
                id="resource-link-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Label (optional, e.g. Lecture 5 recording)"
                maxLength={120}
                className={`${field} w-full`}
              />
            </div>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Links are saved on this device only and are cleared when you sign out.</p>
          {error && (
            <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className="min-h-[44px] px-3.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium cursor-pointer"
            >
              Save link
            </button>
            <button
              type="button"
              onClick={() => {
                setAdding(false);
                setError('');
              }}
              className="min-h-[44px] px-3 rounded-lg border border-zinc-300 dark:border-zinc-600 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg border border-zinc-300 dark:border-zinc-600 text-sm font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer ${
            compact ? 'text-xs' : ''
          }`}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add link or video</span>
        </button>
      )}
    </div>
  );
};
