import type { GraphNode } from '../lib/graph';
import { LIKE_TAG } from '../lib/supabase';

type Props = { node: GraphNode | null };

export function NotePanel({ node }: Props) {
  if (!node) {
    return (
      <aside className="panel">
        <div className="empty">Click a node to see its content.</div>
      </aside>
    );
  }
  const preview = node.content.length > 1200 ? node.content.slice(0, 1200) + '…' : node.content;
  return (
    <aside className="panel">
      <h2>{node.title}</h2>
      <div className="tags">
        {node.tags.length === 0 && <span className="tag">untagged</span>}
        {node.tags.map((t) => (
          <span key={t} className={`tag${t === LIKE_TAG ? ' liked' : ''}`}>
            #{t}
          </span>
        ))}
      </div>
      <pre>{preview || '(empty note)'}</pre>
    </aside>
  );
}
