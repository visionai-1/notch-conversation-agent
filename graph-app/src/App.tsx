import { useCallback, useEffect, useState } from 'react';
import { Graph } from './components/Graph';
import { NotePanel } from './components/NotePanel';
import { Controls } from './components/Controls';
import { loadLikedSubgraph, type Subgraph, type GraphNode } from './lib/graph';
import { supabase, LIKE_TAG } from './lib/supabase';

export function App() {
  const [hopDepth, setHopDepth] = useState(1);
  const [data, setData] = useState<Subgraph>({ nodes: [], edges: [] });
  const [selected, setSelected] = useState<GraphNode | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setStatus('loading');
    setErrorMessage(null);
    try {
      const sub = await loadLikedSubgraph(supabase, { likeTag: LIKE_TAG, hopDepth });
      setData(sub);
      setSelected(null);
      setStatus('ready');
    } catch (err) {
      setStatus('error');
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  }, [hopDepth]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="app">
      <div className="canvas-wrap">
        <Controls
          hopDepth={hopDepth}
          onHopDepthChange={setHopDepth}
          onSearch={setSearchQuery}
          onReload={load}
        />
        <Graph
          nodes={data.nodes}
          edges={data.edges}
          searchQuery={searchQuery}
          selectedId={selected?.id ?? null}
          onSelect={setSelected}
        />
        <div className={`status${status === 'error' ? ' error' : ''}`}>
          {status === 'loading' && 'Loading…'}
          {status === 'ready' && `${data.nodes.length} nodes · ${data.edges.length} edges · #${LIKE_TAG}`}
          {status === 'error' && `Error: ${errorMessage}`}
          {status === 'idle' && 'Initializing'}
        </div>
      </div>
      <NotePanel node={selected} />
    </div>
  );
}
