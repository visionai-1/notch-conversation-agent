import { useEffect, useMemo, useRef } from 'react';
import * as d3 from 'd3';
import type { GraphEdge, GraphNode } from '../lib/graph';

type SimNode = GraphNode & d3.SimulationNodeDatum;
type SimEdge = d3.SimulationLinkDatum<SimNode> & { src: string; dst: string };

type Props = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  searchQuery: string;
  selectedId: string | null;
  onSelect: (node: GraphNode | null) => void;
};

export function Graph({ nodes, edges, searchQuery, selectedId, onSelect }: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  const neighborIndex = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const n of nodes) map.set(n.id, new Set());
    for (const e of edges) {
      map.get(e.src)?.add(e.dst);
      map.get(e.dst)?.add(e.src);
    }
    return map;
  }, [nodes, edges]);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const { width, height } = svgEl.getBoundingClientRect();
    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const root = svg.append('g');

    const simNodes: SimNode[] = nodes.map((n) => ({ ...n }));
    const simEdges: SimEdge[] = edges.map((e) => ({ ...e, source: e.src, target: e.dst }));

    const linkSel = root
      .append('g')
      .attr('stroke-linecap', 'round')
      .selectAll<SVGLineElement, SimEdge>('line')
      .data(simEdges)
      .join('line')
      .attr('class', 'edge')
      .attr('stroke-width', 1);

    const nodeGroup = root.append('g');
    const nodeSel = nodeGroup
      .selectAll<SVGCircleElement, SimNode>('circle')
      .data(simNodes, (d) => d.id)
      .join('circle')
      .attr('class', (d) => `node ${d.liked ? 'liked' : 'context'}`)
      .attr('r', (d) => (d.liked ? 9 : 5));

    const labelSel = root
      .append('g')
      .selectAll<SVGTextElement, SimNode>('text')
      .data(simNodes, (d) => d.id)
      .join('text')
      .attr('class', 'node-label')
      .attr('dx', (d) => (d.liked ? 12 : 8))
      .attr('dy', 4)
      .text((d) => d.title);

    const simulation = d3
      .forceSimulation<SimNode>(simNodes)
      .force(
        'link',
        d3
          .forceLink<SimNode, SimEdge>(simEdges)
          .id((d) => d.id)
          .distance(70)
          .strength(0.6)
      )
      .force('charge', d3.forceManyBody<SimNode>().strength(-220))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collide', d3.forceCollide<SimNode>().radius((d) => (d.liked ? 16 : 10)))
      .on('tick', () => {
        linkSel
          .attr('x1', (d) => (d.source as SimNode).x ?? 0)
          .attr('y1', (d) => (d.source as SimNode).y ?? 0)
          .attr('x2', (d) => (d.target as SimNode).x ?? 0)
          .attr('y2', (d) => (d.target as SimNode).y ?? 0);
        nodeSel.attr('cx', (d) => d.x ?? 0).attr('cy', (d) => d.y ?? 0);
        labelSel.attr('x', (d) => d.x ?? 0).attr('y', (d) => d.y ?? 0);
      });

    const drag = d3
      .drag<SVGCircleElement, SimNode>()
      .on('start', (event, d) => {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on('drag', (event, d) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on('end', (event, d) => {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      });

    nodeSel.call(drag);

    nodeSel.on('click', (event, d) => {
      event.stopPropagation();
      onSelect(d);
    });
    svg.on('click', () => onSelect(null));

    nodeSel.on('mouseover', (_event, d) => {
      const neighbors = neighborIndex.get(d.id) ?? new Set<string>();
      nodeSel.attr('opacity', (n) => (n.id === d.id || neighbors.has(n.id) ? 1 : 0.15));
      labelSel.attr('opacity', (n) => (n.id === d.id || neighbors.has(n.id) ? 1 : 0.15));
      linkSel.attr('stroke-opacity', (e) => {
        const s = (e.source as SimNode).id;
        const t = (e.target as SimNode).id;
        return s === d.id || t === d.id ? 0.9 : 0.1;
      });
    });
    nodeSel.on('mouseout', () => {
      nodeSel.attr('opacity', 1);
      labelSel.attr('opacity', 1);
      linkSel.attr('stroke-opacity', 0.6);
    });

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.2, 4])
      .on('zoom', (event) => {
        root.attr('transform', event.transform.toString());
      });
    svg.call(zoom);

    return () => {
      simulation.stop();
      svg.on('.zoom', null);
    };
  }, [nodes, edges, neighborIndex, onSelect]);

  useEffect(() => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    const q = searchQuery.trim().toLowerCase();
    svg
      .selectAll<SVGCircleElement, SimNode>('circle.node')
      .classed('selected', (d) => d.id === selectedId)
      .attr('opacity', (d) => {
        if (!q) return 1;
        return d.title.toLowerCase().includes(q) ? 1 : 0.2;
      });
    svg
      .selectAll<SVGTextElement, SimNode>('text.node-label')
      .attr('opacity', (d) => {
        if (!q) return 1;
        return d.title.toLowerCase().includes(q) ? 1 : 0.2;
      });
  }, [searchQuery, selectedId]);

  return <svg ref={svgRef} className="graph" />;
}
