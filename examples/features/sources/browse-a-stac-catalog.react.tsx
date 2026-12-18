/**
 * Browse a STAC catalog — the React version of browse-a-stac-catalog.html.
 *
 * The sidebar is a component under <OmMap>: useOmMap(["viewport",
 * "data:scenes"]) re-renders it as the map moves, and ctx.dataInViewport()
 * gives the items whose footprints meet the view. Which footprints show and
 * which images are on the map is React state: the titles still shown are the
 * layer's filterCategories, and each added image is an <OmLayer> spread with
 * what stacImage() returns for the item. The row under the pointer is state
 * too: it is the footprint layer's highlightedId.
 *
 *   npm install @nika-js/onlymap react react-dom
 */
import { useEffect, useRef, useState } from "react";
import { OmLayer, OmMap, OmOverlay, OmWidget, useOmMap } from "@nika-js/onlymap/react";
import { stacImage, type StacImage } from "@nika-js/onlymap";

const css = `
:root { color-scheme: dark; }
html, body { margin: 0; height: 100%; font-family: system-ui, sans-serif; background: #0d1016; }
.om-map {
  display: block; height: 100vh;
  --om-widget-bg: #12141a;
  --om-widget-fg: #f2f4f8;
  --om-widget-muted: #8a90a0;
  --om-widget-border: #262a34;
  --om-widget-hover-bg: #1b1f28;
}

.side { background: rgba(18,20,26,.92); color: #e8ebf2; padding: 10px 12px; border-radius: 8px;
        font: 12px/1.45 system-ui, sans-serif; width: 260px; max-height: 55vh; overflow: auto; }
.side h2 { font-size: 12px; font-weight: 600; margin: 0 0 6px; color: #7ee0c2; }
.side ul { list-style: none; margin: 0; padding: 0; }
.side li { padding: 6px 0; border-top: 1px solid #262a34; }
.side li.hot, .side li:hover { background: #1b1f28; box-shadow: inset 3px 0 #7ee0c2; margin: 0 -12px; padding: 6px 12px; }
.side .title { all: unset; cursor: pointer; font-weight: 600; }
.side .title:hover, .side .title:focus-visible { text-decoration: underline; }
.side .meta, .side .empty { color: #8a90a0; }
.side .actions { display: flex; align-items: center; gap: 10px; margin-top: 4px; }
.side label { display: flex; align-items: center; gap: 4px; cursor: pointer; color: #b8c0d0; }
.side .add { margin-left: auto; font: inherit; color: #e8ebf2; background: #1b1f28; border: 1px solid #262a34;
             border-radius: 5px; padding: 2px 8px; cursor: pointer; }
.side .add[aria-pressed="true"] { background: #7ee0c2; color: #0d1016; border-color: transparent; }

.panel { background: rgba(18,20,26,.92); color: #e8ebf2; padding: 10px 13px; border-radius: 8px;
         font: 12px/1.5 system-ui, sans-serif; max-width: 290px; }
.panel strong { color: #7ee0c2; }
.panel div { margin-top: 6px; color: #b8c0d0; }
`;

/** A catalog item as the layer holds it: a GeoJSON Feature with the item's STAC properties. */
type Item = { id: string; properties: { title: string; collection: string; gsd: number; datetime: string } };

/** A picked feature's field as text — what {{field}} shows in the HTML template. */
const txt = (value: unknown): string => (value == null ? "" : String(value));

/** The elevation images share one colour ramp and one range, so two sites compare. */
const ELEVATION_LOOK = { colormap: "terrain", min: 600, max: 3300, nodata: -9999 };

/** An image on the map: the item it came from, and what stacImage() found for it. */
type Added = { item: Item; image: StacImage };

interface SidebarProps {
  /** The titles whose footprints show, or null for all of them. */
  shown: readonly string[] | null;
  setFootprint(all: Item[], title: string, on: boolean): void;
  images: ReadonlyMap<string, Added>;
  toggleImage(item: Item): void;
  /** The row under the pointer or the keyboard focus, or null. */
  light(id: string | null): void;
}

/** The sidebar: the catalog items in view, each with its footprint toggle and an Add/Remove button. */
function InView({ shown, setFootprint, images, toggleImage, light }: SidebarProps) {
  const ctx = useOmMap(["viewport", "data:scenes"]);
  const [view, setView] = useState<{ items: Item[]; all: Item[] }>({ items: [], all: [] });
  useEffect(() => {
    let current = true;
    // { filtered: false } keeps the items whose footprints are hidden, so they can be shown again.
    void Promise.all([ctx.data("scenes", { filtered: false }), ctx.dataInViewport("scenes", { filtered: false })]).then(([all, items]) => {
      if (current) setView({ items: items as Item[], all: all as Item[] });
    });
    return () => {
      current = false;
    };
  }, [ctx]);
  // Hover a footprint and its row lights up: the hover is the map's selection, and its object
  // carries the item's title (unique in this catalog). A hook of its own, so a hover does not re-read the data.
  const { selection } = useOmMap(["selection"]);
  const hot = selection?.layerId === "scenes" ? (selection.object as { title?: string }).title : null;
  const hotRow = useRef<HTMLLIElement>(null);
  useEffect(() => hotRow.current?.scrollIntoView({ block: "nearest" }), [hot]);
  return (
    <div className="side">
      <h2>{view.items.length} of {view.all.length} items in view</h2>
      <ul onPointerLeave={() => light(null)} onBlur={() => light(null)}>
        {view.items.map((item) => {
          const p = item.properties;
          const added = images.has(item.id);
          return (
            <li key={item.id} className={p.title === hot ? "hot" : undefined} ref={p.title === hot ? hotRow : undefined}
              onPointerEnter={() => light(item.id)} onFocus={() => light(item.id)}>
              <button type="button" className="title" title="Fly to this item" onClick={() => ctx.emit("zoom-to-feature", { feature: item, duration: 800 })}>
                {p.title}
              </button>
              <div className="meta">{`${p.collection} · ${p.gsd} m · ${p.datetime.slice(0, 10)}`}</div>
              <div className="actions">
                <label>
                  <input type="checkbox" checked={!shown || shown.includes(p.title)} onChange={(e) => setFootprint(view.all, p.title, e.target.checked)} />
                  Footprint
                </label>
                <button type="button" className="add" aria-pressed={added} onClick={() => toggleImage(item)}>
                  {added ? "Remove image" : "Add to map"}
                </button>
              </div>
            </li>
          );
        })}
        {view.items.length === 0 && <li className="empty">No items here. Zoom out to find them.</li>}
      </ul>
    </div>
  );
}

export default function BrowseASTACCatalog() {
  const [shown, setShown] = useState<readonly string[] | null>(null);
  // The footprint lit up by the sidebar row under the pointer.
  const [lit, light] = useState<string | null>(null);
  // The images on the map, by item id, in the order they were added.
  const [images, setImages] = useState<ReadonlyMap<string, Added>>(new Map());

  const setFootprint = (all: Item[], title: string, on: boolean) => {
    const titles = all.map((item) => item.properties.title);
    const next = (shown ?? titles).filter((t) => t !== title).concat(on ? [title] : []);
    setShown(next.length === titles.length ? null : next);
  };
  const toggleImage = (item: Item) => {
    const next = new Map(images);
    if (next.has(item.id)) next.delete(item.id);
    else {
      const found = stacImage(item);
      if ("error" in found) {
        console.warn(found.error);
        return;
      }
      next.set(item.id, { item, image: found });
    }
    setImages(next);
  };
  // The titles still shown, as the category filter's list: all shown is no filter at all,
  // and none shown keeps one title no item has (an empty list would mean "no filter").
  const filter = shown === null ? {} : { filterCategoryField: "title", filterCategories: shown.length ? [...shown] : [""] };

  return (
    <>
      <style>{css}</style>
      {/* widgetsDim="off": a widget an open overlay covers is dimmed, which would hide the sidebar's highlight. */}
      <OmMap className="om-map" center={[-111.3, 36.85]} zoom={6.3} basemap="none" widgetsDim="off">
        {/* The images added from the sidebar, before the footprints, so the footprints stay on top. */}
        {[...images.values()].map(({ item, image }) => (
          <OmLayer
            key={item.id}
            id={`image-${item.id}`}
            type="COGLayer"
            label={item.properties.title}
            {...image.layerProps}
            {...(item.properties.collection === "elevation" ? ELEVATION_LOOK : {})}
          />
        ))}
        <OmLayer
          id="scenes"
          type="GeoJsonLayer"
          data="/dev/data/stac-southwest/catalog.json"
          label="Catalog items"
          pickable
          stroked
          filled
          getFillColor="$collection === 'relief' ? [126, 224, 194, 24] : [122, 162, 255, 18]"
          getLineColor="$collection === 'relief' ? [126, 224, 194, 255] : [122, 162, 255, 255]"
          lineWidthMinPixels={2}
          highlightColor={[255, 214, 102, 80]}
          highlightedId={lit ?? undefined}
          {...filter}
        />
        <OmOverlay className="om-overlay-name" anchorFrom="selection" selectionType="hover" interactive={false}>
          {(s) => {
            if (!s || s.layerId !== "scenes") return null;
            const o = s.object as Record<string, unknown>;
            return (
              <div style={{ background: "rgba(18,20,26,.92)", color: "#e8ebf2", padding: "6px 9px", borderRadius: "6px", font: "12px/1.4 system-ui, sans-serif" }}>
                <strong>{txt(o.title)}</strong>
                <br />
                collection: {txt(o.collection)} · {txt(o.gsd)} m
              </div>
            );
          }}
        </OmOverlay>
        <OmWidget position="top-left">
          <InView light={light} shown={shown} setFootprint={setFootprint} images={images} toggleImage={toggleImage} />
        </OmWidget>
        <OmWidget type="legend" position="top-right" title="Layers" />
        <OmWidget type="zoom-controls" position="bottom-right" />
        <OmWidget position="bottom-left">
          <div className="panel">
            <strong>A catalog on your own machine</strong>
            <div>
              Each outline is one item in the catalog: blue for elevation, green for shaded relief. The list shows the items in view. Zoom in on a site and it gets shorter. Add an item's image to the map from the list.
            </div>
          </div>
        </OmWidget>
      </OmMap>
    </>
  );
}
