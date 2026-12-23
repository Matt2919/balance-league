// Draws the pictures that watch.js films. In: a folder as argument, one line of JSON per picture on stdin:
// { texts: [[text, x, y, size]], boxes: [[x, y, w, h, red, green, blue]] }, on 1280 by 720 with y from the top.
import AppKit

let into = CommandLine.arguments[1]
var n = 0
while let line = readLine() {
  autoreleasepool {
    let o = try! JSONSerialization.jsonObject(with: line.data(using: .utf8)!) as! [String: Any]
    let map = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: 1280, pixelsHigh: 720, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: map)
    NSColor(red: 0.16, green: 0.2, blue: 0.3, alpha: 1).setFill()
    NSRect(x: 0, y: 0, width: 1280, height: 720).fill()
    for b in o["boxes"] as! [[Double]] {
      NSColor(red: b[4], green: b[5], blue: b[6], alpha: 1).setFill()
      NSRect(x: b[0], y: 720 - b[1] - b[3], width: b[2], height: b[3]).fill()
    }
    for t in o["texts"] as! [[Any]] {
      let size = (t[3] as! NSNumber).doubleValue
      (t[0] as! String).draw(at: NSPoint(x: (t[1] as! NSNumber).doubleValue, y: 720 - (t[2] as! NSNumber).doubleValue - size * 1.2), withAttributes: [.font: NSFont.boldSystemFont(ofSize: size), .foregroundColor: NSColor.white])
    }
    n += 1
    try! map.representation(using: .jpeg, properties: [.compressionFactor: 0.9])!.write(to: URL(fileURLWithPath: String(format: "%@/%05d.jpg", into, n)))
  }
}
