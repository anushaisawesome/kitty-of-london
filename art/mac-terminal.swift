// Makes the Mac Terminal profiles from the terminal themes, so all three match.
//   swift art/mac-terminal.swift        (run it from the repo folder)
import AppKit
let names = ["Black", "Red", "Green", "Yellow", "Blue", "Magenta", "Cyan", "White"]
func packed(_ hex: String) -> Data {
  let v = Int(hex.dropFirst(), radix: 16)!, c = { (s: Int) in CGFloat((v >> s) & 255) / 255 }
  return try! NSKeyedArchiver.archivedData(withRootObject: NSColor(srgbRed: c(16), green: c(8), blue: c(0), alpha: 1), requiringSecureCoding: false)
}
for (file, title) in [("lunar-pink", "Lunar Pink"), ("pastel-pink", "Pastel Pink")] {
  var p: [String: Any] = ["name": title, "type": "Window Settings", "ProfileCurrentVersion": 2.09, "FontAntialias": true, "columnCount": 120, "rowCount": 36]
  for line in try! String(contentsOfFile: "terminal/themes/\(file)", encoding: .utf8).split(separator: "\n") where !line.hasPrefix("#") {
    let part = line.components(separatedBy: "=").map { $0.trimmingCharacters(in: .whitespaces) }
    switch part[0] {
    case "background": p["BackgroundColor"] = packed(part[1])
    case "foreground": p["TextColor"] = packed(part[1]); p["TextBoldColor"] = packed(part[1])
    case "cursor-color": p["CursorColor"] = packed(part[1])
    case "selection-background": p["SelectionColor"] = packed(part[1])
    case "palette": let n = Int(part[1])!; p["ANSI" + (n > 7 ? "Bright" : "") + names[n % 8] + "Color"] = packed(part[2])
    default: break
    }
  }
  try! PropertyListSerialization.data(fromPropertyList: p, format: .xml, options: 0).write(to: URL(fileURLWithPath: "terminal/mac-terminal/\(title).terminal"))
}
