import type { SupabaseClient } from '@supabase/supabase-js';

export type NoteRow = {
  id: string;
  title: string;
  tags: string[];
  content: string;
};

export type LinkRow = { src: string; dst: string };

export type GraphNode = {
  id: string;
  title: string;
  tags: string[];
  content: string;
  liked: boolean;
};

export type GraphEdge = { src: string; dst: string };

export type Subgraph = { nodes: GraphNode[]; edges: GraphEdge[] };

export async function loadLikedSubgraph(
  client: SupabaseClient,
  opts: { likeTag: string; hopDepth: number }
): Promise<Subgraph> {
  const { likeTag, hopDepth } = opts;

  const { data: likedRows, error: likedErr } = await client
    .from('notes')
    .select('id, title, tags, content')
    .contains('tags', [likeTag]);
  if (likedErr) throw likedErr;
  const liked = (likedRows ?? []) as NoteRow[];
  const likedIds = new Set(liked.map((n) => n.id));

  const reachable = new Set<string>(likedIds);
  let frontier = new Set<string>(likedIds);

  for (let depth = 0; depth < hopDepth && frontier.size > 0; depth += 1) {
    const frontierIds = [...frontier];
    const { data: edgeRows, error: edgeErr } = await client
      .from('links')
      .select('src, dst')
      .or(`src.in.(${frontierIds.join(',')}),dst.in.(${frontierIds.join(',')})`);
    if (edgeErr) throw edgeErr;
    const nextFrontier = new Set<string>();
    for (const e of (edgeRows ?? []) as LinkRow[]) {
      if (!reachable.has(e.src)) {
        reachable.add(e.src);
        nextFrontier.add(e.src);
      }
      if (!reachable.has(e.dst)) {
        reachable.add(e.dst);
        nextFrontier.add(e.dst);
      }
    }
    frontier = nextFrontier;
  }

  const ids = [...reachable];
  if (ids.length === 0) return { nodes: [], edges: [] };

  const { data: noteRows, error: noteErr } = await client
    .from('notes')
    .select('id, title, tags, content')
    .in('id', ids);
  if (noteErr) throw noteErr;

  const { data: allEdges, error: allEdgesErr } = await client
    .from('links')
    .select('src, dst')
    .in('src', ids)
    .in('dst', ids);
  if (allEdgesErr) throw allEdgesErr;

  const nodes: GraphNode[] = ((noteRows ?? []) as NoteRow[]).map((n) => ({
    id: n.id,
    title: n.title,
    tags: n.tags,
    content: n.content,
    liked: likedIds.has(n.id),
  }));

  return { nodes, edges: (allEdges ?? []) as GraphEdge[] };
}
