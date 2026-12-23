// Reads the text in pictures with the text recognition built into macOS. Paths come in on stdin, one line of JSON
// per picture goes out: { file, lines: [{ text, x, y, w, h, sure }] }, with places from 0 to 1 and y from the top.
// "fast" reads plain letters well and fancy ones badly, but needs no model that macOS must prepare first.
import Foundation
import Vision

let files = AnyIterator { readLine() }.filter { !$0.isEmpty }
let fast = CommandLine.arguments.contains("fast")
let lock = NSLock()
var next = 0
func each<T>(_ body: () -> T) -> T { lock.lock(); defer { lock.unlock() }; return body() }

func read(_ file: String) {
  let request = VNRecognizeTextRequest()
  request.recognitionLevel = fast ? .fast : .accurate
  request.usesLanguageCorrection = false
  try? VNImageRequestHandler(url: URL(fileURLWithPath: file)).perform([request])
  let lines: [[String: Any]] = (request.results ?? []).compactMap { seen in
    guard let best = seen.topCandidates(1).first else { return nil }
    let b = seen.boundingBox
    return ["text": best.string, "x": b.minX, "y": 1 - b.maxY, "w": b.width, "h": b.height, "sure": best.confidence]
  }
  guard let data = try? JSONSerialization.data(withJSONObject: ["file": file, "lines": lines]) else { return }
  each { FileHandle.standardOutput.write(data + "\n".data(using: .utf8)!) }
}

// Threads of its own: text recognition needs the system's shared ones and would wait for them forever.
let done = DispatchSemaphore(value: 0)
for _ in 0..<3 {
  let thread = Thread {
    while let file = each({ () -> String? in defer { next += 1 }; return next < files.count ? files[next] : nil }) { autoreleasepool { read(file) } }
    done.signal()
  }
  thread.stackSize = 8 << 20
  thread.start()
}
for _ in 0..<3 { done.wait() }
