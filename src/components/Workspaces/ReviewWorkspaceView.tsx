import React, { useState } from 'react';
import { CheckCircle2, Lock, MessageSquarePlus, Trash2, Unlock } from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';

export const ReviewWorkspaceView: React.FC = () => {
  const [commentText, setCommentText] = useState('');
  const {
    project,
    activePageId,
    togglePageLock,
    addReviewComment,
    toggleReviewResolved,
    deleteReviewComment,
    setWorkspace,
    jumpToElement,
  } = useProjectStore();

  if (!project) return null;

  const comments = project.reviewComments || [];

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addReviewComment(activePageId, commentText.trim());
    setCommentText('');
  };

  return (
    <div className="flex-1 flex flex-col bg-cad-bg overflow-y-auto p-5 space-y-6">
      {/* Page Release & Locking */}
      <div className="bg-cad-panel border border-cad-border rounded-lg p-4 space-y-3">
        <div className="text-sm font-semibold text-slate-100">
          Page Release & Revision Locks (Revision {project.revision})
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {project.pages.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between p-3 rounded border border-cad-border bg-cad-surface/50 text-xs"
            >
              <div>
                <div className="font-mono font-semibold text-cyan-400">
                  {p.higherLevelFunction}{p.mountingLocation}/{p.pageNumber} — {p.title}
                </div>
                <div className="text-[11px] text-slate-400">
                  {p.locked ? 'Released & Locked (Read-Only on Canvas)' : 'Draft / Editable'}
                </div>
              </div>
              <button
                onClick={() => togglePageLock(p.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-medium ${
                  p.locked
                    ? 'bg-red-500/15 border-red-500/40 text-red-300'
                    : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                }`}
              >
                {p.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                <span>{p.locked ? 'Unlock' : 'Lock Page'}</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Review Comments */}
      <div className="bg-cad-panel border border-cad-border rounded-lg p-4 space-y-3">
        <div className="text-sm font-semibold text-slate-100">Engineering Review Comments</div>

        <form onSubmit={handleAdd} className="flex gap-2">
          <input
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Add review note for active sheet (e.g. Verify -Q1 trip curve)..."
            className="flex-1 bg-cad-bg border border-cad-border rounded px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span>Add Comment</span>
          </button>
        </form>

        {comments.length === 0 ? (
          <div className="text-xs text-slate-500 py-4 text-center">
            No review comments yet. Add one above to track design review items.
          </div>
        ) : (
          <div className="space-y-2">
            {comments.map((c) => {
              const p = project.pages.find((pg) => pg.id === c.pageId);
              return (
                <div
                  key={c.id}
                  className="flex items-center justify-between p-2.5 rounded border border-cad-border bg-cad-surface/40 text-xs"
                >
                  <div
                    className="cursor-pointer flex-1"
                    onClick={() => {
                      setWorkspace('Schematic');
                      jumpToElement(c.pageId, c.x, c.y);
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-cyan-400">
                        {p ? `${p.higherLevelFunction}${p.mountingLocation}/${p.pageNumber}` : '-'}
                      </span>
                      <span className="text-slate-400">• {c.author}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                          c.resolved ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                        }`}
                      >
                        {c.resolved ? 'RESOLVED' : 'OPEN'}
                      </span>
                    </div>
                    <div className={`mt-1 ${c.resolved ? 'line-through text-slate-500' : 'text-slate-200'}`}>
                      {c.text}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 ml-2">
                    <button
                      onClick={() => toggleReviewResolved(c.id)}
                      title="Toggle Resolved"
                      className="p-1 rounded hover:bg-cad-hover text-emerald-400"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => deleteReviewComment(c.id)}
                      title="Delete Comment"
                      className="p-1 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
