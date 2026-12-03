// AniCraft corpus generator (JSFL, run inside Adobe Animate by a person, never by an agent).
//
// Authors every case of animate/ (storytold/anicraft-corpus) from scratch: rectangles and
// ovals drawn by this script, turned into symbols and animated with the tweens each case names.
// No imported images, sounds, templates, presets or sample files; no text (so no fonts).
//
// For each case it writes, under animate/<case>/:
//   <case>.fla          the document, saved by Animate
//   <case>.expect.json  what this script built: stage, layers, symbols, tweens and the values it
//                       set at each key (its own inputs), plus the tween type Animate reports
//   frames/NNNN.png     Animate's export of the frames the case lists, for people to look at
// and animate/PROVENANCE.json with the Animate version and the date.
//
// Run: see README.md in this folder. Set ONLY below to a case name pattern to make a subset.
//
// Clean room: this script uses only Animate's public JavaScript API (the "Extending Animate"
// documentation) and keeps its output. Everything drawn is our own geometry and colours.

var ONLY = null; // e.g. /^motion-/ to make only the motion tween cases

// ---------------------------------------------------------------------------------------------
// Paths and output
// ---------------------------------------------------------------------------------------------

/// The repository root: this script lives in <root>/tools/animate-jsfl/.
function rootURI() {
    var s = fl.scriptURI;
    var parts = s.split("/");
    parts.splice(parts.length - 3, 3);
    return parts.join("/");
}

var ROOT = rootURI();
var OUT = ROOT + "/animate";

function ensureFolder(uri) {
    if (!FLfile.exists(uri)) {
        FLfile.createFolder(uri);
    }
}

/// JSON without relying on a JSON object in the script engine: plain objects, arrays, strings,
/// numbers, booleans and null, keys in the order they were added, two-space indent.
function toJSON(v, indent) {
    indent = indent || "";
    var next = indent + "  ";
    if (v === null || v === undefined) {
        return "null";
    }
    if (typeof v === "number") {
        return isFinite(v) ? String(Math.round(v * 10000) / 10000) : "null";
    }
    if (typeof v === "boolean") {
        return v ? "true" : "false";
    }
    if (typeof v === "string") {
        return "\"" + v.replace(/\\/g, "\\\\").replace(/"/g, "\\\"").replace(/\n/g, "\\n") + "\"";
    }
    var out = [];
    var i;
    if (v instanceof Array) {
        if (v.length === 0) {
            return "[]";
        }
        for (i = 0; i < v.length; i++) {
            out.push(next + toJSON(v[i], next));
        }
        return "[\n" + out.join(",\n") + "\n" + indent + "]";
    }
    for (var k in v) {
        if (v.hasOwnProperty(k)) {
            out.push(next + toJSON(k) + ": " + toJSON(v[k], next));
        }
    }
    return out.length ? "{\n" + out.join(",\n") + "\n" + indent + "}" : "{}";
}

function pad4(n) {
    var s = String(n);
    while (s.length < 4) {
        s = "0" + s;
    }
    return s;
}

// ---------------------------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------------------------

/// Sets the fill and stroke the next shapes are drawn with. `stroke` null: no stroke.
function paints(doc, fillColor, strokeColor, strokeWidth) {
    var fill = doc.getCustomFill();
    fill.style = "solid";
    fill.color = fillColor;
    doc.setCustomFill(fill);
    var stroke = doc.getCustomStroke();
    if (strokeColor) {
        stroke.style = "solid";
        stroke.color = strokeColor;
        stroke.thickness = strokeWidth || 1;
    } else {
        stroke.style = "noStroke";
    }
    doc.setCustomStroke(stroke);
}

/// Draws `shape` ({kind: "rect" | "oval", x, y, w, h, fill, stroke}) on the current layer and
/// frame, as merged artwork.
function draw(doc, shape) {
    paints(doc, shape.fill, shape.stroke || null, shape.strokeWidth || 1);
    var r = { left: shape.x, top: shape.y, right: shape.x + shape.w, bottom: shape.y + shape.h };
    if (shape.kind === "oval") {
        doc.addNewOval(r, false, true);
    } else {
        doc.addNewRectangle(r, 0, false, true);
    }
}

/// Selects everything on the current layer at the current frame, only.
function selectLayerContents(doc) {
    doc.selectNone();
    doc.selectAll();
}

// ---------------------------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------------------------

/// Moves, turns, scales and fades the selected instance so that it has `key`'s values (those
/// it names). Done as a person would (move, rotate, scale), so a motion tween records a
/// property key at the current frame.
function applyKey(doc, key) {
    var e = doc.selection[0];
    if (!e) {
        throw new Error("nothing selected to key");
    }
    if (key.x !== undefined || key.y !== undefined) {
        var dx = key.x !== undefined ? key.x - e.x : 0;
        var dy = key.y !== undefined ? key.y - e.y : 0;
        if (dx !== 0 || dy !== 0) {
            doc.moveSelectionBy({ x: dx, y: dy });
        }
    }
    e = doc.selection[0];
    if (key.rotation !== undefined && key.rotation !== e.rotation) {
        doc.rotateSelection(key.rotation - e.rotation, "transformation point");
    }
    e = doc.selection[0];
    if (key.scaleX !== undefined || key.scaleY !== undefined) {
        var sx = key.scaleX !== undefined ? key.scaleX / e.scaleX : 1;
        var sy = key.scaleY !== undefined ? key.scaleY / e.scaleY : 1;
        if (sx !== 1 || sy !== 1) {
            doc.scaleSelection(sx, sy, "transformation point");
        }
    }
    e = doc.selection[0];
    if (key.alpha !== undefined) {
        e.colorMode = "alpha";
        e.colorAlphaPercent = key.alpha;
    }
}

/// What Animate says the selected instance's values are now (read back for expect.json, so a
/// key Animate adjusted shows as such next to the value the case asked for).
function readKey(doc, frame) {
    var e = doc.selection[0];
    return {
        frame: frame,
        x: e.x,
        y: e.y,
        rotation: e.rotation,
        scaleX: e.scaleX,
        scaleY: e.scaleY,
        alpha: e.colorMode === "alpha" ? e.colorAlphaPercent : 100
    };
}

// ---------------------------------------------------------------------------------------------
// Cases
// ---------------------------------------------------------------------------------------------
//
// Each case: name, stage {w, h, fps, bg}, frames (how many), layers (bottom first), export (the
// frames Animate renders to PNG). A layer: name, shape (drawn at frame 0), symbol {type, name}
// (the shape becomes an instance of it, registration at its centre), tween ("motion",
// "classic" or "shape"), keys [{frame, x, y, rotation, scaleX, scaleY, alpha}], ease (classic:
// -100..100), customEase (classic: points of one curve for every property), shapeTo (shape
// tween: the shape at the last frame).

var STAGE = { w: 320, h: 180, fps: 24, bg: "#FFFFFF" };

var CASES = [
    {
        name: "motion-move",
        stage: STAGE, frames: 24, export: [0, 12, 23],
        layers: [{
            name: "Square",
            shape: { kind: "rect", x: 20, y: 60, w: 60, h: 60, fill: "#E04040" },
            symbol: { type: "graphic", name: "Square" },
            tween: "motion",
            keys: [{ frame: 0, x: 50, y: 90 }, { frame: 23, x: 270, y: 90 }]
        }]
    },
    {
        name: "motion-three-keys",
        stage: STAGE, frames: 36, export: [0, 9, 18, 27, 35],
        layers: [{
            name: "Ball",
            shape: { kind: "oval", x: 20, y: 20, w: 40, h: 40, fill: "#3070E0" },
            symbol: { type: "movie clip", name: "Ball" },
            tween: "motion",
            keys: [{ frame: 0, x: 40, y: 40 }, { frame: 18, x: 160, y: 140 }, { frame: 35, x: 280, y: 40 }]
        }]
    },
    {
        name: "motion-rotate-scale",
        stage: STAGE, frames: 24, export: [0, 12, 23],
        layers: [{
            name: "Bar",
            shape: { kind: "rect", x: 130, y: 80, w: 60, h: 20, fill: "#30A050", stroke: "#000000", strokeWidth: 2 },
            symbol: { type: "graphic", name: "Bar" },
            tween: "motion",
            keys: [{ frame: 0, x: 160, y: 90, rotation: 0, scaleX: 1, scaleY: 1 }, { frame: 23, x: 160, y: 90, rotation: 90, scaleX: 2, scaleY: 0.5 }]
        }]
    },
    {
        name: "motion-fade",
        stage: STAGE, frames: 24, export: [0, 12, 23],
        layers: [{
            name: "Disc",
            shape: { kind: "oval", x: 130, y: 60, w: 60, h: 60, fill: "#F0A020" },
            symbol: { type: "movie clip", name: "Disc" },
            tween: "motion",
            keys: [{ frame: 0, x: 160, y: 90, alpha: 100 }, { frame: 23, x: 160, y: 90, alpha: 20 }]
        }]
    },
    {
        name: "motion-two-layers",
        stage: STAGE, frames: 24, export: [0, 12, 23],
        layers: [{
            name: "Back",
            shape: { kind: "rect", x: 20, y: 20, w: 50, h: 50, fill: "#8040C0" },
            symbol: { type: "graphic", name: "Back" },
            tween: "motion",
            keys: [{ frame: 0, x: 45, y: 45 }, { frame: 23, x: 45, y: 135 }]
        }, {
            name: "Front",
            shape: { kind: "oval", x: 250, y: 20, w: 50, h: 50, fill: "#20B0B0" },
            symbol: { type: "graphic", name: "Front" },
            tween: "motion",
            keys: [{ frame: 0, x: 275, y: 45 }, { frame: 12, x: 160, y: 90 }, { frame: 23, x: 45, y: 45, rotation: 45 }]
        }]
    },
    {
        name: "classic-ease-in",
        stage: STAGE, frames: 24, export: [0, 6, 12, 18, 23],
        layers: [{
            name: "Square",
            shape: { kind: "rect", x: 20, y: 60, w: 60, h: 60, fill: "#E04040" },
            symbol: { type: "graphic", name: "Square" },
            tween: "classic", ease: -100,
            keys: [{ frame: 0, x: 50, y: 90 }, { frame: 23, x: 270, y: 90 }]
        }]
    },
    {
        name: "classic-ease-out",
        stage: STAGE, frames: 24, export: [0, 6, 12, 18, 23],
        layers: [{
            name: "Square",
            shape: { kind: "rect", x: 20, y: 60, w: 60, h: 60, fill: "#E04040" },
            symbol: { type: "graphic", name: "Square" },
            tween: "classic", ease: 100,
            keys: [{ frame: 0, x: 50, y: 90 }, { frame: 23, x: 270, y: 90 }]
        }]
    },
    {
        name: "classic-custom-ease",
        stage: STAGE, frames: 24, export: [0, 6, 12, 18, 23],
        layers: [{
            name: "Square",
            shape: { kind: "rect", x: 20, y: 60, w: 60, h: 60, fill: "#E04040" },
            symbol: { type: "graphic", name: "Square" },
            tween: "classic",
            // One cubic segment: anchor, control, control, anchor (our own curve).
            customEase: [{ x: 0, y: 0 }, { x: 0.6, y: 0 }, { x: 0.4, y: 1 }, { x: 1, y: 1 }],
            keys: [{ frame: 0, x: 50, y: 90 }, { frame: 23, x: 270, y: 90 }]
        }]
    },
    {
        name: "shape-rect-to-oval",
        stage: STAGE, frames: 24, export: [0, 12, 23],
        layers: [{
            name: "Morph",
            shape: { kind: "rect", x: 40, y: 50, w: 80, h: 80, fill: "#2050A0" },
            tween: "shape",
            shapeTo: { kind: "oval", x: 200, y: 40, w: 100, h: 100, fill: "#A02050" }
        }]
    }
];

// ---------------------------------------------------------------------------------------------
// Building one case
// ---------------------------------------------------------------------------------------------

function tweenTypeAt(tl, layerIndex, frame) {
    var f = tl.layers[layerIndex].frames[frame];
    return f ? f.tweenType : null;
}

function buildLayer(doc, tl, layerIndex, spec, frames) {
    var out = { name: spec.name, shape: spec.shape, tween: spec.tween };
    tl.setSelectedLayers(layerIndex);
    tl.currentLayer = layerIndex;
    tl.currentFrame = 0;
    draw(doc, spec.shape);
    if (frames > 1) {
        tl.insertFrames(frames - 1, false, 1);
    }
    if (spec.tween === "shape") {
        tl.convertToBlankKeyframes(frames - 1, frames);
        tl.currentFrame = frames - 1;
        draw(doc, spec.shapeTo);
        tl.setFrameProperty("tweenType", "shape", 0, 1);
        out.shapeTo = spec.shapeTo;
        out.tweenType = tweenTypeAt(tl, layerIndex, 0);
        return out;
    }
    selectLayerContents(doc);
    doc.convertToSymbol(spec.symbol.type, spec.symbol.name, "center");
    out.symbol = spec.symbol;
    var asked = [];
    var got = [];
    var i;
    if (spec.tween === "motion") {
        tl.currentFrame = 0;
        selectLayerContents(doc);
        tl.setSelectedFrames(0, frames);
        tl.createMotionObject(0, frames);
        for (i = 0; i < spec.keys.length; i++) {
            var k = spec.keys[i];
            tl.currentFrame = k.frame;
            selectLayerContents(doc);
            applyKey(doc, k);
            asked.push(k);
            got.push(readKey(doc, k.frame));
        }
    } else {
        // Classic: a keyframe at each key, tweened from each to the next.
        for (i = 0; i < spec.keys.length; i++) {
            var key = spec.keys[i];
            if (key.frame > 0) {
                tl.convertToKeyframes(key.frame, key.frame + 1);
            }
            tl.currentFrame = key.frame;
            selectLayerContents(doc);
            applyKey(doc, key);
            asked.push(key);
            got.push(readKey(doc, key.frame));
        }
        for (i = 0; i + 1 < spec.keys.length; i++) {
            var start = spec.keys[i].frame;
            tl.setSelectedFrames(start, start + 1);
            tl.createClassicTween();
            var f = tl.layers[layerIndex].frames[start];
            if (spec.ease !== undefined) {
                f.tweenEasing = spec.ease;
            }
            if (spec.customEase) {
                f.hasCustomEase = true;
                f.useSingleEaseCurve = true;
                f.setCustomEase("all", spec.customEase);
            }
        }
        if (spec.ease !== undefined) {
            out.ease = spec.ease;
        }
        if (spec.customEase) {
            out.customEase = spec.customEase;
        }
    }
    out.keys = asked;
    out.keysAsAnimateHasThem = got;
    out.tweenType = tweenTypeAt(tl, layerIndex, 0);
    return out;
}

function buildCase(c) {
    var folder = OUT + "/" + c.name;
    ensureFolder(folder);
    ensureFolder(folder + "/frames");
    var doc = fl.createDocument("timeline");
    doc.width = c.stage.w;
    doc.height = c.stage.h;
    doc.frameRate = c.stage.fps;
    doc.backgroundColor = c.stage.bg;
    var tl = doc.getTimeline();
    var layers = [];
    // A new document has one layer: it is the bottom one. Layers go on top in order.
    for (var i = 0; i < c.layers.length; i++) {
        var index;
        if (i === 0) {
            index = 0;
            tl.layers[0].name = c.layers[0].name;
        } else {
            tl.currentLayer = 0;
            index = tl.addNewLayer(c.layers[i].name, "normal", true);
        }
        layers.push(buildLayer(doc, tl, index, c.layers[i], c.frames));
    }
    var fla = folder + "/" + c.name + ".fla";
    if (!fl.saveDocument(doc, fla)) {
        throw new Error("could not save " + fla);
    }
    for (var e = 0; e < c.export.length; e++) {
        tl.currentFrame = c.export[e];
        doc.exportPNG(folder + "/frames/" + pad4(c.export[e]) + ".png", true, true);
    }
    var expect = {
        name: c.name,
        made_by: "tools/animate-jsfl/generate.jsfl",
        stage: c.stage,
        frames: c.frames,
        // Bottom first, as built.
        layers: layers,
        exported_frames: c.export
    };
    FLfile.write(folder + "/" + c.name + ".expect.json", toJSON(expect) + "\n");
    fl.closeDocument(doc, false);
}

// ---------------------------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------------------------

ensureFolder(OUT);
var made = [];
var failed = [];
for (var n = 0; n < CASES.length; n++) {
    if (ONLY && !ONLY.test(CASES[n].name)) {
        continue;
    }
    try {
        buildCase(CASES[n]);
        made.push(CASES[n].name);
    } catch (err) {
        failed.push(CASES[n].name + ": " + err);
    }
}
FLfile.write(OUT + "/PROVENANCE.json", toJSON({
    made_by: "tools/animate-jsfl/generate.jsfl",
    animate_version: fl.version,
    generated: String(new Date()),
    cases: made,
    failed: failed
}) + "\n");
fl.trace("AniCraft corpus: made " + made.length + " case(s)" + (failed.length ? ", failed: " + failed.join("; ") : ""));
