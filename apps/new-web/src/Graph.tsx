import { useEffect, useMemo, useRef, useState } from "react";
import { Search, RotateCcw, ZoomIn, ZoomOut, Network } from "lucide-react";
import { Button, Empty, Panel, External } from "./ui";
import type { PublicData, Workspace } from "./domain";

type Node = {
  id: string;
  name: string;
  kind: "paper" | "author";
  group: string;
  year: number;
  x: number;
  y: number;
  z: number;
};
export default function Graph({
  data,
  workspace,
  profile,
  read,
}: {
  data: PublicData;
  workspace: Workspace;
  profile: (id: string) => void;
  read: (id: string) => void;
}) {
  const [mode, setMode] = useState<"paper" | "author">("paper"),
    [dimension, setDimension] = useState<"2d" | "3d">("2d"),
    [query, setQuery] = useState(""),
    [topic, setTopic] = useState(""),
    [year, setYear] = useState(""),
    [collection, setCollection] = useState("");
  const [selected, setSelected] = useState<string | null>(null),
    [hover, setHover] = useState<string | null>(null),
    [zoom, setZoom] = useState(1),
    [pan, setPan] = useState({ x: 0, y: 0 }),
    [webglError, setWebglError] = useState(""),
    [focus3d, setFocus3d] = useState<string | null>(null);
  const svg = useRef<SVGSVGElement>(null),
    canvasHost = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(
    null,
  );
  const model = useMemo(() => {
    const nodes: Node[] = [];
    const eligible = new Set(
      workspace.papers
        .filter((p) => !collection || p.category_ids.includes(collection))
        .map((p) => p.publicId)
        .filter(Boolean),
    );
    const all =
      mode === "paper"
        ? data.papers.map((p) => ({
            id: p.id,
            name: p.title,
            group: p.topics[0] ?? "Research",
            year: p.year,
          }))
        : data.researchers.map((a) => ({
            id: a.id,
            name: a.name,
            group: a.topics[0] ?? "Research",
            year: 0,
          }));
    const filtered = all
      .filter(
        (n) =>
          (!query || n.name.toLowerCase().includes(query.toLowerCase())) &&
          (!topic || n.group === topic) &&
          (!year ||
            (mode === "paper"
              ? n.year === Number(year)
              : data.papers.some(
                  (p) =>
                    p.year === Number(year) &&
                    p.authors.some((a) => a.id === n.id),
                ))) &&
          (!collection ||
            (mode === "paper"
              ? eligible.has(n.id)
              : data.papers.some(
                  (p) =>
                    eligible.has(p.id) && p.authors.some((a) => a.id === n.id),
                ))),
      )
      .slice(0, 120);
    filtered.forEach((n, i) => {
      const angle = i * 2.39996,
        r = 55 + Math.sqrt(i) * 36;
      nodes.push({
        ...n,
        kind: mode,
        x: Math.cos(angle) * r,
        y: Math.sin(angle) * r,
        z: Math.sin(i * 1.7) * 80,
      });
    });
    const ids = new Set(nodes.map((n) => n.id));
    const edges = (
      mode === "paper" ? data.paperEdges : data.authorEdges
    ).filter((e) => ids.has(e.source) && ids.has(e.target));
    return { nodes, edges };
  }, [data, workspace, mode, query, topic, year, collection]);
  const chosen = model.nodes.find((n) => n.id === (hover || selected));
  const related = new Set([
    selected,
    ...model.edges
      .filter((e) => e.source === selected || e.target === selected)
      .flatMap((e) => [e.source, e.target]),
  ]);
  useEffect(() => {
    if (dimension !== "3d" || !canvasHost.current) return;
    let disposed = false;
    let clean = () => {};
    const host = canvasHost.current;
    void import("three")
      .then((THREE) => {
        if (disposed) return;
        try {
          const renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
          });
          renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
          host.append(renderer.domElement);
          const scene = new THREE.Scene();
          const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 3000);
          const target = model.nodes.find((n) => n.id === focus3d);
          camera.position.set(
            target?.x ?? 0,
            target?.y ?? 0,
            (target?.z ?? 0) + 850 / zoom,
          );
          camera.lookAt(target?.x ?? 0, target?.y ?? 0, target?.z ?? 0);
          const meshMap = new Map<InstanceType<typeof THREE.Mesh>, Node>();
          const geometries: InstanceType<typeof THREE.BufferGeometry>[] = [],
            materials: InstanceType<typeof THREE.Material>[] = [];
          for (const node of model.nodes) {
            const geo = new THREE.SphereGeometry(
                node.id === selected ? 11 : 8,
                14,
                10,
              ),
              mat = new THREE.MeshBasicMaterial({
                color: node.id === selected ? "#e9c886" : "#83cfc0",
              });
            geometries.push(geo);
            materials.push(mat);
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.set(node.x, node.y, node.z);
            scene.add(mesh);
            meshMap.set(mesh, node);
          }
          for (const edge of model.edges) {
            const a = model.nodes.find((n) => n.id === edge.source)!,
              b = model.nodes.find((n) => n.id === edge.target)!;
            const geo = new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(a.x, a.y, a.z),
                new THREE.Vector3(b.x, b.y, b.z),
              ]),
              mat = new THREE.LineBasicMaterial({
                color: "#658e99",
                transparent: true,
                opacity: 0.5,
              });
            geometries.push(geo);
            materials.push(mat);
            scene.add(new THREE.Line(geo, mat));
          }
          const draw = () => renderer.render(scene, camera);
          const resize = () => {
            renderer.setSize(host.clientWidth, host.clientHeight);
            camera.aspect = host.clientWidth / Math.max(1, host.clientHeight);
            camera.updateProjectionMatrix();
            draw();
          };
          const observer = new ResizeObserver(resize);
          observer.observe(host);
          resize();
          const raycaster = new THREE.Raycaster(),
            pointer = new THREE.Vector2();
          let down: { x: number; y: number } | null = null,
            moved = false;
          const point = (e: PointerEvent) => {
            const r = renderer.domElement.getBoundingClientRect();
            pointer.set(
              ((e.clientX - r.left) / r.width) * 2 - 1,
              (-(e.clientY - r.top) / r.height) * 2 + 1,
            );
            raycaster.setFromCamera(pointer, camera);
            return meshMap.get(
              raycaster.intersectObjects([...meshMap.keys()])[0]
                ?.object as InstanceType<typeof THREE.Mesh>,
            );
          };
          const onDown = (e: PointerEvent) => {
            moved = false;
            down = { x: e.clientX, y: e.clientY };
            renderer.domElement.setPointerCapture(e.pointerId);
          };
          const onMove = (e: PointerEvent) => {
            if (down) {
              if (
                Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y) >
                2
              )
                moved = true;
              scene.rotation.y += (e.clientX - down.x) * 0.005;
              scene.rotation.x += (e.clientY - down.y) * 0.005;
              down = { x: e.clientX, y: e.clientY };
              draw();
            } else setHover(point(e)?.id ?? null);
          };
          const onUp = (e: PointerEvent) => {
            down = null;
            if (!moved) setSelected(point(e)?.id ?? null);
          };
          const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            camera.position.z = Math.max(
              180,
              Math.min(1800, camera.position.z + e.deltaY),
            );
            draw();
          };
          renderer.domElement.addEventListener("pointerdown", onDown);
          renderer.domElement.addEventListener("pointermove", onMove);
          renderer.domElement.addEventListener("pointerup", onUp);
          renderer.domElement.addEventListener("wheel", onWheel, {
            passive: false,
          });
          clean = () => {
            observer.disconnect();
            renderer.domElement.removeEventListener("pointerdown", onDown);
            renderer.domElement.removeEventListener("pointermove", onMove);
            renderer.domElement.removeEventListener("pointerup", onUp);
            renderer.domElement.removeEventListener("wheel", onWheel);
            geometries.forEach((g) => g.dispose());
            materials.forEach((m) => m.dispose());
            renderer.dispose();
            renderer.domElement.remove();
          };
        } catch {
          setWebglError(
            "WebGL is unavailable. The accessible 2D graph remains fully usable.",
          );
          setDimension("2d");
        }
      })
      .catch(() => {
        setWebglError("3D could not be loaded. Use the 2D graph.");
        setDimension("2d");
      });
    return () => {
      disposed = true;
      clean();
    };
  }, [dimension, model, selected, zoom, focus3d]);
  const reset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSelected(null);
    setFocus3d(null);
  };
  return (
    <div className="nw-page nw-graph-page">
      <header className="nw-page-heading">
        <div>
          <span className="nw-eyebrow">Research connections</span>
          <h1>Knowledge Graph</h1>
          <p>Follow evidence, not proximity. Every edge has a source.</p>
        </div>
        <div className="nw-segment">
          {(["paper", "author"] as const).map((x) => (
            <Button
              key={x}
              aria-pressed={mode === x}
              onClick={() => {
                setMode(x);
                reset();
              }}
            >
              {x === "paper" ? "Paper Graph" : "Author Graph"}
            </Button>
          ))}
        </div>
      </header>
      <Panel className="nw-graph-tools">
        <label>
          <Search size={16} />
          <input
            aria-label="Search graph"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a paper or researcher…"
          />
        </label>
        <select
          aria-label="Graph topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
        >
          <option value="">All topics</option>
          {[
            ...new Set([
              ...data.papers.flatMap((p) => p.topics),
              ...data.researchers.flatMap((a) => a.topics),
            ]),
          ].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label="Graph collection"
          value={collection}
          onChange={(e) => setCollection(e.target.value)}
        >
          <option value="">All collections</option>
          {workspace.collections.map((c) => (
            <option value={c.id} key={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        {
          <select
            aria-label="Graph year"
            value={year}
            onChange={(e) => setYear(e.target.value)}
          >
            <option value="">All years</option>
            {[...new Set(data.papers.map((p) => p.year))]
              .sort()
              .reverse()
              .map((y) => (
                <option key={y}>{y}</option>
              ))}
          </select>
        }
        <div className="nw-segment">
          {(["2d", "3d"] as const).map((d) => (
            <Button
              key={d}
              aria-pressed={dimension === d}
              onClick={() => setDimension(d)}
            >
              {d.toUpperCase()}
            </Button>
          ))}
        </div>
        <Button
          aria-label="Zoom graph in"
          onClick={() => setZoom((z) => Math.min(3, z + 0.2))}
        >
          <ZoomIn size={16} />
        </Button>
        <Button
          aria-label="Zoom graph out"
          onClick={() => setZoom((z) => Math.max(0.4, z - 0.2))}
        >
          <ZoomOut size={16} />
        </Button>
        <Button onClick={reset}>
          <RotateCcw size={15} />
          Reset
        </Button>
      </Panel>
      {webglError && <p role="status">{webglError}</p>}
      <div className="nw-graph-stage nw-panel">
        <div className="nw-graph-caption">
          <span>
            {model.nodes.length} nodes · {model.edges.length} verified{" "}
            {mode === "paper" ? "citations" : "collaborations"}
          </span>
          <small>At most 120 nodes · filter for a local view</small>
        </div>
        {!model.nodes.length ? (
          <Empty icon={<Network />} title="No verified connections yet">
            Sync public data, clear filters, or add catalog papers to a
            collection.
          </Empty>
        ) : dimension === "3d" ? (
          <div
            className="nw-webgl"
            ref={canvasHost}
            aria-label="3D research graph"
          />
        ) : (
          <svg
            ref={svg}
            className="nw-svg-graph"
            viewBox="0 0 1000 600"
            aria-label={`${mode} research graph`}
            onPointerDown={(e) => {
              if (e.target === e.currentTarget) {
                drag.current = {
                  x: e.clientX,
                  y: e.clientY,
                  ox: pan.x,
                  oy: pan.y,
                };
                e.currentTarget.setPointerCapture(e.pointerId);
              }
            }}
            onPointerMove={(e) => {
              if (drag.current)
                setPan({
                  x: drag.current.ox + e.clientX - drag.current.x,
                  y: drag.current.oy + e.clientY - drag.current.y,
                });
            }}
            onPointerUp={() => {
              drag.current = null;
            }}
            onWheel={(e) => {
              setZoom((z) => Math.max(0.4, Math.min(3, z - e.deltaY * 0.001)));
            }}
          >
            <g
              transform={`translate(${500 + pan.x},${300 + pan.y}) scale(${zoom})`}
            >
              {model.edges.map((e) => {
                const a = model.nodes.find((n) => n.id === e.source)!,
                  b = model.nodes.find((n) => n.id === e.target)!;
                return (
                  <line
                    key={e.source + e.target}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    className={
                      selected && related.has(e.source) && related.has(e.target)
                        ? "active"
                        : ""
                    }
                  />
                );
              })}
              {model.nodes.map((n) => (
                <g
                  key={n.id}
                  className={
                    "nw-graph-node " + (selected === n.id ? "selected" : "")
                  }
                  tabIndex={0}
                  role="button"
                  aria-label={n.name}
                  transform={`translate(${n.x},${n.y})`}
                  onMouseEnter={() => setHover(n.id)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(n.id)}
                  onBlur={() => setHover(null)}
                  onClick={() => setSelected(n.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelected(n.id);
                    }
                  }}
                >
                  <circle r={selected === n.id ? 11 : 8} />
                  <text y={25} textAnchor="middle">
                    {n.name.length > 29 ? n.name.slice(0, 27) + "…" : n.name}
                  </text>
                </g>
              ))}
            </g>
          </svg>
        )}
        {chosen && (
          <aside className="nw-graph-detail nw-surface">
            <span className="nw-eyebrow">
              {chosen.kind === "author" ? "Researcher" : "Publication"}
            </span>
            <h3>{chosen.name}</h3>
            {chosen.kind === "author" ? (
              <>
                {(() => {
                  const a = data.researchers.find((a) => a.id === chosen.id)!;
                  return (
                    <>
                      <p>
                        {a.institutions.join(" · ") ||
                          "Affiliation unavailable"}
                      </p>
                      <p>{a.topics.join(" · ")}</p>
                      <ul>
                        {a.works.slice(0, 3).map((id) => (
                          <li key={id}>
                            {data.papers.find((p) => p.id === id)?.title}
                          </li>
                        ))}
                      </ul>
                      <External href={a.source}>OpenAlex profile</External>
                    </>
                  );
                })()}
                <Button kind="primary" onClick={() => profile(chosen.id)}>
                  Researcher profile
                </Button>
              </>
            ) : (
              <>
                <p>
                  {data.papers
                    .find((p) => p.id === chosen.id)
                    ?.authors.slice(0, 3)
                    .map((a) => a.name)
                    .join(", ")}
                </p>
                <p>
                  {chosen.year} ·{" "}
                  {data.papers.find((p) => p.id === chosen.id)?.venue}
                </p>
                <Button onClick={() => read(chosen.id)}>Open paper</Button>
              </>
            )}
            {model.edges
              .filter((e) => e.source === chosen.id || e.target === chosen.id)
              .slice(0, 5)
              .map((e) => (
                <External key={e.source + e.target} href={e.provenance}>
                  Verified {mode === "paper" ? "citation" : "coauthorship"}{" "}
                  source
                </External>
              ))}
            <Button
              onClick={() => {
                const n = model.nodes.find((n) => n.id === chosen.id)!;
                setSelected(n.id);
                setFocus3d(n.id);
                setPan({ x: -n.x * zoom, y: -n.y * zoom });
              }}
            >
              Focus node
            </Button>
          </aside>
        )}
      </div>
      <div className="nw-graph-access">
        <strong>Accessible node list</strong>
        {model.nodes.map((n) => (
          <Button key={n.id} onClick={() => setSelected(n.id)}>
            {n.name}
          </Button>
        ))}
      </div>
    </div>
  );
}
