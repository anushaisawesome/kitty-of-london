// Draws the cute terminal backgrounds. Run:  swift art/render-backgrounds.swift terminal/backgrounds
// Every image is transparent with the art kept to the right and bottom, where
// terminal text rarely reaches, so text on the left stays clean.
// Each design comes in a "dark" colourway (for lunar-pink) and a "light" one (for pastel-pink).
import CoreGraphics
import CoreImage
import CoreText
import Foundation
import ImageIO
import UniformTypeIdentifiers

let W = 2400.0, H = 1500.0
let outDir = URL(fileURLWithPath: CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : FileManager.default.currentDirectoryPath)

struct RNG {
    var s: UInt64
    mutating func next() -> Double {
        s = s &* 6364136223846793005 &+ 1442695040888963407
        return Double(s >> 11) / Double(UInt64(1) << 53)
    }
    mutating func r(_ a: Double, _ b: Double) -> Double { a + (b - a) * next() }
}

struct RGB { let r, g, b: Double
    init(_ hex: UInt32) { r = Double((hex >> 16) & 255) / 255; g = Double((hex >> 8) & 255) / 255; b = Double(hex & 255) / 255 }
    func cg(_ a: Double = 1) -> CGColor { CGColor(srgbRed: r, green: g, blue: b, alpha: a) }
}

struct Palette {
    let petal, petalInner, centre, stamen, branch, branchLight, leaf, leafDark, bud, cat, catShade, catLine, blush: RGB
    let bg: RGB, text: RGB, accent: RGB, accent2: RGB
}

let dark = Palette(petal: RGB(0xf7a8c8), petalInner: RGB(0xfff0f6), centre: RGB(0xe0457f), stamen: RGB(0xffd6e6),
                   branch: RGB(0x6e5560), branchLight: RGB(0x9a7f8a), leaf: RGB(0x9fd4a8), leafDark: RGB(0x6fa57c),
                   bud: RGB(0xf06aa6), cat: RGB(0xf6dce8), catShade: RGB(0xd9b3c6), catLine: RGB(0x8a5a72), blush: RGB(0xff9cc6),
                   bg: RGB(0x131313), text: RGB(0xdddddd), accent: RGB(0xf564c6), accent2: RGB(0x79e0e2))
let light = Palette(petal: RGB(0xe35289), petalInner: RGB(0xffffff), centre: RGB(0xa3195b), stamen: RGB(0xfff3f8),
                    branch: RGB(0x8a5a6c), branchLight: RGB(0xb88a9c), leaf: RGB(0x5f9e6e), leafDark: RGB(0x3f7a50),
                    bud: RGB(0xc8215f), cat: RGB(0xffffff), catShade: RGB(0xf3c6d8), catLine: RGB(0x87405c), blush: RGB(0xf06aa6),
                    bg: RGB(0xfae2eb), text: RGB(0x5c0a29), accent: RGB(0xb0185f), accent2: RGB(0x0b6570))

// One transparent layer, top-left origin.
func layer() -> CGContext {
    let c = CGContext(data: nil, width: Int(W), height: Int(H), bitsPerComponent: 8, bytesPerRow: 0,
                      space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    c.translateBy(x: 0, y: H); c.scaleBy(x: 1, y: -1)
    c.setShouldAntialias(true); c.interpolationQuality = .high
    return c
}

let ci = CIContext(options: [.workingColorSpace: CGColorSpace(name: CGColorSpace.sRGB)!])
func blurred(_ c: CGContext, _ radius: Double) -> CIImage {
    let img = CIImage(cgImage: c.makeImage()!)
    if radius <= 0 { return img }
    return img.clampedToExtent().applyingGaussianBlur(sigma: radius).cropped(to: img.extent)
}
func stack(_ layers: [CIImage]) -> CIImage {
    var out = CIImage(color: CIColor(red: 0, green: 0, blue: 0, alpha: 0)).cropped(to: CGRect(x: 0, y: 0, width: W, height: H))
    for l in layers { out = l.composited(over: out) }
    return out
}
func save(_ img: CIImage, _ name: String) {
    let url = name.hasPrefix("/") ? URL(fileURLWithPath: name) : outDir.appendingPathComponent(name)
    try! ci.writePNGRepresentation(of: img, to: url, format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
    print("wrote \(url.path)")
}

// ---------- shapes

func petalPath(_ L: Double) -> CGPath {
    let w = L * 0.56, p = CGMutablePath()
    p.move(to: .init(x: 0, y: 0))
    p.addCurve(to: .init(x: -w * 0.42, y: -L), control1: .init(x: -w * 0.95, y: -L * 0.22), control2: .init(x: -w * 1.1, y: -L * 0.82))
    p.addQuadCurve(to: .init(x: 0, y: -L * 0.86), control: .init(x: -w * 0.12, y: -L * 0.97))
    p.addQuadCurve(to: .init(x: w * 0.42, y: -L), control: .init(x: w * 0.12, y: -L * 0.97))
    p.addCurve(to: .init(x: 0, y: 0), control1: .init(x: w * 1.1, y: -L * 0.82), control2: .init(x: w * 0.95, y: -L * 0.22))
    p.closeSubpath()
    return p
}

func fillPetal(_ c: CGContext, _ L: Double, _ pal: Palette, _ a: Double) {
    let path = petalPath(L)
    c.saveGState(); c.addPath(path); c.clip()
    let g = CGGradient(colorsSpace: CGColorSpace(name: CGColorSpace.sRGB)!,
                       colors: [pal.petalInner.cg(a), pal.petal.cg(a), pal.petal.cg(a * 0.92)] as CFArray, locations: [0, 0.55, 1])!
    c.drawRadialGradient(g, startCenter: .zero, startRadius: 0, endCenter: .zero, endRadius: L * 1.05, options: [])
    c.restoreGState()
    // A faint vein down the middle.
    c.setStrokeColor(pal.petalInner.cg(a * 0.35)); c.setLineWidth(max(0.8, L * 0.02))
    c.move(to: .init(x: 0, y: -L * 0.12)); c.addLine(to: .init(x: 0, y: -L * 0.7)); c.strokePath()
}

func blossom(_ c: CGContext, _ x: Double, _ y: Double, _ size: Double, _ rot: Double, _ pal: Palette, _ a: Double = 1, openness: Double = 1) {
    c.saveGState(); c.translateBy(x: x, y: y); c.rotate(by: rot)
    for i in 0..<5 {
        c.saveGState(); c.rotate(by: Double(i) * 2 * .pi / 5)
        c.scaleBy(x: 0.75 + 0.25 * openness, y: openness)
        fillPetal(c, size, pal, a)
        c.restoreGState()
    }
    // Stamens.
    var rng = RNG(s: UInt64(abs(x * 13 + y * 7)) + 1)
    for _ in 0..<11 {
        let ang = rng.r(0, 2 * .pi), len = size * rng.r(0.22, 0.42)
        let ex = cos(ang) * len, ey = sin(ang) * len
        c.setStrokeColor(pal.centre.cg(a * 0.8)); c.setLineWidth(max(0.8, size * 0.025))
        c.move(to: .zero); c.addLine(to: .init(x: ex, y: ey)); c.strokePath()
        c.setFillColor(pal.stamen.cg(a)); let d = size * 0.06
        c.fillEllipse(in: CGRect(x: ex - d / 2, y: ey - d / 2, width: d, height: d))
    }
    c.setFillColor(pal.centre.cg(a * 0.9)); let cr = size * 0.13
    c.fillEllipse(in: CGRect(x: -cr, y: -cr, width: cr * 2, height: cr * 2))
    c.restoreGState()
}

func looseePetal(_ c: CGContext, _ x: Double, _ y: Double, _ size: Double, _ rot: Double, _ pal: Palette, _ a: Double) {
    c.saveGState(); c.translateBy(x: x, y: y); c.rotate(by: rot); c.scaleBy(x: 1, y: 0.8)
    c.translateBy(x: 0, y: size * 0.5)
    fillPetal(c, size, pal, a)
    c.restoreGState()
}

func bud(_ c: CGContext, _ x: Double, _ y: Double, _ size: Double, _ rot: Double, _ pal: Palette, _ a: Double = 1) {
    c.saveGState(); c.translateBy(x: x, y: y); c.rotate(by: rot)
    c.setFillColor(pal.leafDark.cg(a))
    c.fillEllipse(in: CGRect(x: -size * 0.32, y: -size * 0.15, width: size * 0.64, height: size * 0.55))
    let p = CGMutablePath()
    p.move(to: .init(x: 0, y: 0))
    p.addCurve(to: .init(x: 0, y: -size), control1: .init(x: -size * 0.55, y: -size * 0.2), control2: .init(x: -size * 0.3, y: -size * 0.85))
    p.addCurve(to: .init(x: 0, y: 0), control1: .init(x: size * 0.3, y: -size * 0.85), control2: .init(x: size * 0.55, y: -size * 0.2))
    c.addPath(p); c.setFillColor(pal.bud.cg(a)); c.fillPath()
    c.addPath(p); c.setStrokeColor(pal.petalInner.cg(a * 0.35)); c.setLineWidth(1.2); c.strokePath()
    c.restoreGState()
}

func leaf(_ c: CGContext, _ x: Double, _ y: Double, _ size: Double, _ rot: Double, _ pal: Palette, _ a: Double = 1) {
    c.saveGState(); c.translateBy(x: x, y: y); c.rotate(by: rot)
    let p = CGMutablePath()
    p.move(to: .zero)
    p.addCurve(to: .init(x: size, y: 0), control1: .init(x: size * 0.25, y: -size * 0.34), control2: .init(x: size * 0.7, y: -size * 0.3))
    p.addCurve(to: .zero, control1: .init(x: size * 0.7, y: size * 0.3), control2: .init(x: size * 0.25, y: size * 0.34))
    c.saveGState(); c.addPath(p); c.clip()
    let g = CGGradient(colorsSpace: CGColorSpace(name: CGColorSpace.sRGB)!, colors: [pal.leafDark.cg(a), pal.leaf.cg(a)] as CFArray, locations: [0, 1])!
    c.drawLinearGradient(g, start: .zero, end: .init(x: size, y: 0), options: [])
    c.restoreGState()
    c.setStrokeColor(pal.leafDark.cg(a * 0.8)); c.setLineWidth(max(1, size * 0.03))
    c.move(to: .zero); c.addQuadCurve(to: .init(x: size * 0.92, y: 0), control: .init(x: size * 0.5, y: -size * 0.04)); c.strokePath()
    c.restoreGState()
}

func bez(_ p0: CGPoint, _ p1: CGPoint, _ p2: CGPoint, _ p3: CGPoint, _ t: Double) -> CGPoint {
    let u = 1 - t
    return CGPoint(x: u*u*u*p0.x + 3*u*u*t*p1.x + 3*u*t*t*p2.x + t*t*t*p3.x,
                   y: u*u*u*p0.y + 3*u*u*t*p1.y + 3*u*t*t*p2.y + t*t*t*p3.y)
}

// A tapering branch: thick at p0, thin at p3. Returns sample points for hanging blossoms on.
@discardableResult
func branch(_ c: CGContext, _ p0: CGPoint, _ p1: CGPoint, _ p2: CGPoint, _ p3: CGPoint, _ r0: Double, _ r1: Double, _ pal: Palette, _ a: Double = 1) -> [CGPoint] {
    var pts: [CGPoint] = []
    let n = 420
    c.setFillColor(pal.branch.cg(a))
    for i in 0...n {
        let t = Double(i) / Double(n), q = bez(p0, p1, p2, p3, t), r = r0 + (r1 - r0) * t
        c.fillEllipse(in: CGRect(x: q.x - r, y: q.y - r, width: r * 2, height: r * 2))
        if i % 20 == 0 { pts.append(q) }
    }
    c.setFillColor(pal.branchLight.cg(a * 0.45))
    for i in 0...n {
        let t = Double(i) / Double(n), q = bez(p0, p1, p2, p3, t), r = (r0 + (r1 - r0) * t) * 0.35
        c.fillEllipse(in: CGRect(x: q.x - r, y: q.y - r * 2.2, width: r * 2, height: r * 1.4))
    }
    return pts
}

// ---------- designs

// 1. Petal drift: only soft drifting petals and a few out-of-focus blossoms, all on the right.
func petalDrift(_ pal: Palette) -> CIImage {
    var rng = RNG(s: 7)
    let far = layer(), mid = layer(), near = layer()
    for _ in 0..<26 {
        let x = W * rng.r(0.6, 1.0), y = H * rng.r(0.0, 1.0)
        looseePetal(far, x, y, rng.r(12, 20), rng.r(0, 6.3), pal, rng.r(0.35, 0.6))
    }
    for _ in 0..<13 {
        let x = W * pow(rng.r(0.45, 1.0), 0.8), y = H * rng.r(0.05, 0.9)
        looseePetal(mid, x, y, rng.r(26, 38), rng.r(0, 6.3), pal, rng.r(0.65, 0.95))
    }
    // A small sharp sprig tucked into the bottom right corner.
    let sprig = layer()
    let pts = branch(sprig, .init(x: W + 30, y: H * 0.99), .init(x: W * 0.96, y: H * 0.95), .init(x: W * 0.93, y: H * 0.93), .init(x: W * 0.885, y: H * 0.915), 10, 3, pal)
    leaf(sprig, pts[6].x, pts[6].y, 46, 2.3, pal, 0.9)
    leaf(sprig, pts[13].x, pts[13].y, 40, 1.0, pal, 0.9)
    blossom(sprig, pts[3].x - 10, pts[3].y - 30, 40, 0.3, pal)
    blossom(sprig, pts[10].x, pts[10].y + 28, 34, 1.1, pal)
    blossom(sprig, pts[16].x + 6, pts[16].y - 22, 30, 2.0, pal, 1, openness: 0.85)
    bud(sprig, pts[pts.count - 1].x - 4, pts[pts.count - 1].y, 17, -1.3, pal)
    blossom(near, W * 0.985, H * 0.62, 70, 1.2, pal, 0.5)
    looseePetal(near, W * 0.80, H * 0.97, 44, 2.0, pal, 0.55)
    return stack([blurred(far, 5), blurred(mid, 0.8), blurred(near, 9), blurred(sprig, 0.5)])
}

// 2. Blossom branch: a cherry branch coming in from the top right, with leaves and falling petals.
func blossomBranch(_ pal: Palette) -> CIImage {
    var rng = RNG(s: 42)
    let back = layer(), main = layer(), fall = layer(), near = layer()
    // A thinner branch behind, out of focus.
    branch(back, .init(x: W + 40, y: H * 0.34), .init(x: W * 0.92, y: H * 0.30), .init(x: W * 0.86, y: H * 0.42), .init(x: W * 0.76, y: H * 0.40), 9, 3, pal, 0.6)
    for (fx, fy, s) in [(0.80, 0.37, 30.0), (0.86, 0.43, 26.0), (0.93, 0.31, 34.0), (0.77, 0.43, 22.0)] {
        blossom(back, W * fx, H * fy, s, rng.r(0, 6), pal, 0.65)
    }
    // Main branch.
    let pts = branch(main, .init(x: W + 30, y: -30), .init(x: W * 0.93, y: H * 0.10), .init(x: W * 0.84, y: H * 0.05), .init(x: W * 0.66, y: H * 0.17), 19, 4, pal)
    let twig = branch(main, .init(x: W * 0.86, y: H * 0.075), .init(x: W * 0.83, y: H * 0.15), .init(x: W * 0.80, y: H * 0.21), .init(x: W * 0.765, y: H * 0.255), 7, 2.5, pal)
    for (i, q) in pts.enumerated() where i > 2 && i % 2 == 0 {
        leaf(main, q.x, q.y + 6, rng.r(40, 58), rng.r(0.6, 2.2), pal, 0.9)
    }
    for (i, q) in (pts + twig).enumerated() where i % 3 == 1 {
        let s = rng.r(30, 48)
        blossom(main, q.x + rng.r(-24, 24), q.y + rng.r(10, 40), s, rng.r(0, 6), pal, 1, openness: rng.r(0.85, 1))
    }
    for q in [pts[pts.count - 1], twig[twig.count - 1], pts[pts.count - 4]] {
        bud(main, q.x - 8, q.y + 4, rng.r(16, 22), rng.r(-1.6, -0.6), pal)
    }
    // Falling petals drifting down the right side.
    for _ in 0..<22 {
        let t = rng.next(), x = W * (0.62 + 0.36 * rng.next()), y = H * (0.25 + 0.72 * t)
        looseePetal(fall, x, y, rng.r(14, 24), rng.r(0, 6.3), pal, rng.r(0.5, 0.85))
    }
    looseePetal(near, W * 0.95, H * 0.82, 52, 0.9, pal, 0.55)
    looseePetal(near, W * 0.88, H * 0.95, 40, 2.6, pal, 0.5)
    return stack([blurred(back, 5), blurred(main, 0.6), blurred(fall, 1.4), blurred(near, 10)])
}

// 3. Kitty nap: a little cat asleep on a blossom branch in the bottom right corner.
func kittyNap(_ pal: Palette) -> CIImage {
    var rng = RNG(s: 99)
    let back = layer(), main = layer(), fall = layer()
    // Branch the cat lies on, coming in from the right edge.
    let pts = branch(main, .init(x: W + 40, y: H * 0.80), .init(x: W * 0.92, y: H * 0.79), .init(x: W * 0.80, y: H * 0.83), .init(x: W * 0.66, y: H * 0.80), 20, 5, pal)
    for (i, q) in pts.enumerated() where i % 3 == 0 && i > 0 {
        leaf(main, q.x, q.y + 10, rng.r(38, 52), rng.r(0.9, 2.3), pal, 0.85)
    }
    for (i, q) in pts.enumerated() where i % 4 == 2 {
        blossom(main, q.x + rng.r(-10, 10), q.y + rng.r(18, 40), rng.r(28, 40), rng.r(0, 6), pal)
    }
    bud(main, pts[pts.count - 1].x - 6, pts[pts.count - 1].y, 18, -1.2, pal)

    // The cat, curled up on the branch.
    let cx = W * 0.845, cy = H * 0.752
    let c = main
    // Tail curling round the front.
    c.setStrokeColor(pal.catShade.cg()); c.setLineWidth(30); c.setLineCap(.round)
    c.move(to: .init(x: cx + 120, y: cy + 40))
    c.addCurve(to: .init(x: cx - 120, y: cy + 62), control1: .init(x: cx + 150, y: cy + 95), control2: .init(x: cx - 40, y: cy + 95))
    c.strokePath()
    // Body.
    let body = CGRect(x: cx - 150, y: cy - 78, width: 290, height: 150)
    c.saveGState(); c.addEllipse(in: body); c.clip()
    let g = CGGradient(colorsSpace: CGColorSpace(name: CGColorSpace.sRGB)!, colors: [pal.cat.cg(), pal.catShade.cg()] as CFArray, locations: [0.35, 1])!
    c.drawRadialGradient(g, startCenter: .init(x: cx - 10, y: cy - 40), startRadius: 0, endCenter: .init(x: cx, y: cy), endRadius: 190, options: [.drawsAfterEndLocation])
    c.restoreGState()
    // Tail tip over the body.
    c.setStrokeColor(pal.cat.cg()); c.setLineWidth(26)
    c.move(to: .init(x: cx - 60, y: cy + 66)); c.addQuadCurve(to: .init(x: cx - 128, y: cy + 50), control: .init(x: cx - 100, y: cy + 74)); c.strokePath()
    // Head.
    let hx = cx - 130, hy = cy - 30, hr = 66.0
    for side in [-1.0, 1.0] {
        let ear = CGMutablePath()
        ear.move(to: .init(x: hx + side * 18, y: hy - hr * 0.72))
        ear.addLine(to: .init(x: hx + side * 54, y: hy - hr * 1.32))
        ear.addLine(to: .init(x: hx + side * 66, y: hy - hr * 0.42))
        ear.closeSubpath()
        c.addPath(ear); c.setFillColor(pal.cat.cg()); c.fillPath()
        c.addPath(ear); c.setStrokeColor(pal.catShade.cg()); c.setLineWidth(3); c.setLineJoin(.round); c.strokePath()
        let inner = CGMutablePath()
        inner.move(to: .init(x: hx + side * 30, y: hy - hr * 0.78))
        inner.addLine(to: .init(x: hx + side * 52, y: hy - hr * 1.14))
        inner.addLine(to: .init(x: hx + side * 58, y: hy - hr * 0.6))
        inner.closeSubpath()
        c.addPath(inner); c.setFillColor(pal.blush.cg(0.55)); c.fillPath()
    }
    c.saveGState(); c.addEllipse(in: CGRect(x: hx - hr * 1.08, y: hy - hr * 0.92, width: hr * 2.16, height: hr * 1.84)); c.clip()
    c.drawRadialGradient(g, startCenter: .init(x: hx - 10, y: hy - 20), startRadius: 0, endCenter: .init(x: hx, y: hy), endRadius: hr * 1.4, options: [.drawsAfterEndLocation])
    c.restoreGState()
    // Sleepy eyes, nose, blush.
    c.setStrokeColor(pal.catLine.cg()); c.setLineWidth(5)
    for side in [-1.0, 1.0] {
        c.move(to: .init(x: hx + side * 32 - 13, y: hy + 2))
        c.addQuadCurve(to: .init(x: hx + side * 32 + 13, y: hy + 2), control: .init(x: hx + side * 32, y: hy + 13))
        c.strokePath()
        c.setFillColor(pal.blush.cg(0.45))
        c.fillEllipse(in: CGRect(x: hx + side * 44 - 14, y: hy + 16, width: 28, height: 15))
    }
    c.setFillColor(pal.blush.cg(0.95))
    let nose = CGMutablePath(); nose.move(to: .init(x: hx - 7, y: hy + 16)); nose.addLine(to: .init(x: hx + 7, y: hy + 16)); nose.addLine(to: .init(x: hx, y: hy + 24)); nose.closeSubpath()
    c.addPath(nose); c.fillPath()
    // Paws tucked in front.
    c.setFillColor(pal.cat.cg())
    c.fillEllipse(in: CGRect(x: hx + 30, y: cy + 46, width: 50, height: 32))
    c.fillEllipse(in: CGRect(x: hx + 76, y: cy + 50, width: 46, height: 28))
    // A blossom tucked behind one ear.
    blossom(c, hx + 64, hy - hr * 1.0, 24, 0.5, pal)
    // Sleepy z's.
    let font = CTFontCreateWithName("Menlo-Bold" as CFString, 38, nil)
    for (i, (dx, dy, s)) in [(70.0, -150.0, 1.0), (108.0, -196.0, 0.78), (138.0, -232.0, 0.6)].enumerated() {
        _ = i
        c.saveGState(); c.translateBy(x: hx + dx, y: hy + dy); c.scaleBy(x: s, y: -s)
        let attr = [kCTFontAttributeName: font, kCTForegroundColorAttributeName: pal.petal.cg(0.9)] as CFDictionary
        let line = CTLineCreateWithAttributedString(CFAttributedStringCreate(nil, "z" as CFString, attr))
        c.textPosition = .zero; CTLineDraw(line, c)
        c.restoreGState()
    }
    // A few petals drifting above.
    for _ in 0..<14 {
        looseePetal(fall, W * rng.r(0.66, 0.99), H * rng.r(0.25, 0.68), rng.r(14, 22), rng.r(0, 6.3), pal, rng.r(0.5, 0.85))
    }
    blossom(back, W * 0.97, H * 0.58, 60, 0.3, pal, 0.5)
    blossom(back, W * 0.72, H * 0.93, 50, 1.3, pal, 0.45)
    return stack([blurred(back, 9), blurred(fall, 1.4), blurred(main, 0.5)])
}

// ---------- preview: the image over the theme colour at the given opacity, with sample terminal text on top.

func preview(_ art: CIImage, _ pal: Palette, _ opacity: Double, _ name: String) {
    let c = layer()
    c.setFillColor(pal.bg.cg()); c.fill(CGRect(x: 0, y: 0, width: W, height: H))
    let artImg = ci.createCGImage(art, from: art.extent)!
    c.saveGState(); c.translateBy(x: 0, y: H); c.scaleBy(x: 1, y: -1); c.setAlpha(opacity)
    c.draw(artImg, in: CGRect(x: 0, y: 0, width: W, height: H)); c.restoreGState()
    let font = CTFontCreateWithName("Menlo" as CFString, 26, nil)
    let lines: [(String, RGB)] = [
        ("~/emg-scope main ❯ claude", pal.accent),
        ("✻ Welcome back!  /garden  /kitty  /timeline", pal.accent),
        ("", pal.text),
        ("> can you check the board 2 wiring against the guide and tell me which row is off?", pal.text),
        ("", pal.text),
        ("⏺ Read(boards/board-2.md)  ⎿ Read 214 lines", pal.accent2),
        ("⏺ Row 7 goes to ADC1 pin 4 in the guide but your photo shows it on pin 5. Everything else matches the guide, and the", pal.text),
        ("  multimeter numbers you gave for rows 1-6 are all within range. Move row 7 one hole left, then re-run the beep test on", pal.text),
        ("  that row only. If it still stays silent, check the solder joint on the header, the last photo shows it a bit dull.", pal.text),
        ("", pal.text),
        ("  function bandpass(x, lo = 20, hi = 450) { return filter(x, butter(4, [lo, hi], fs)) } // a long code line to test", pal.accent2),
        ("", pal.text),
        ("────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────", pal.accent),
        ("> █", pal.text),
        ("────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────", pal.accent),
    ]
    for (i, (s, col)) in lines.enumerated() {
        let attr = [kCTFontAttributeName: font, kCTForegroundColorAttributeName: col.cg()] as CFDictionary
        let line = CTLineCreateWithAttributedString(CFAttributedStringCreate(nil, s as CFString, attr))
        c.saveGState(); c.translateBy(x: 30, y: 70 + Double(i) * 40 + Double(i > 11 ? 400 : 0)); c.scaleBy(x: 1, y: -1)
        c.textPosition = .zero; CTLineDraw(line, c); c.restoreGState()
    }
    save(CIImage(cgImage: c.makeImage()!), name)
}

let designs: [(String, (Palette) -> CIImage)] = [("petal-drift", petalDrift), ("blossom-branch", blossomBranch), ("kitty-nap", kittyNap)]
// Optional second argument: a folder for preview images (art + theme colour + sample text).
let previewDir: URL? = CommandLine.arguments.count > 2 ? URL(fileURLWithPath: CommandLine.arguments[2]) : nil
for (name, draw) in designs {
    for (pname, pal) in [("dark", dark), ("light", light)] {
        let art = draw(pal)
        save(art, "\(name)-\(pname).png")
        if let dir = previewDir {
            preview(art, pal, pname == "dark" ? 0.42 : 0.55, dir.appendingPathComponent("preview-\(name)-\(pname).png").path)
        }
    }
}
