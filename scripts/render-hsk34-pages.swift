import AppKit
import Foundation
import PDFKit

let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
let data = try Data(contentsOf: root.appendingPathComponent("docs/hsk134-audit/hsk34-source-map.json"))
let rows = try JSONSerialization.jsonObject(with: data) as! [[String: Any]]
let sourceRoot = "/Users/codecrafterx/Desktop/HSK RESOURCES/真题"
var rendered = 0
for row in rows {
    let level = row["level"] as! Int
    let code = row["code"] as! String
    let folder = row["folder"] as! String
    let questionPdf = row["questionPdf"] as! String
    let path = "\(sourceRoot)/HSK\(level)级真题 32套/\(folder)/\(questionPdf)"
    guard let pdf = PDFDocument(url: URL(fileURLWithPath: path)) else { fatalError("Cannot open \(path)") }
    let manifest = try Data(contentsOf: root.appendingPathComponent("content/exams/\(code.lowercased())/paper.json"))
    let paper = try JSONSerialization.jsonObject(with: manifest) as! [String: Any]
    let questions = paper["questions"] as! [[String: Any]]
    let directory = root.appendingPathComponent("storage/exams/\(code.lowercased())")
    try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    var files = Set<String>()
    for question in questions {
        let presentation = question["presentation"] as! [String: Any]
        for url in presentation["imageUrls"] as! [String] { files.insert(String(url.split(separator: "/").last!)) }
    }
    for file in files.sorted() {
        let number = Int(file.split(separator: "-").last!.split(separator: ".").first!)!
        guard let page = pdf.page(at: number - 1) else { fatalError("Missing page \(number) in \(path)") }
        let target = directory.appendingPathComponent(file)
        if FileManager.default.fileExists(atPath: target.path) { continue }
        let size = page.bounds(for: .mediaBox).size
        let scale = min(2.0, 1500.0 / max(size.width, size.height))
        let image = page.thumbnail(of: NSSize(width: size.width * scale, height: size.height * scale), for: .mediaBox)
        guard let tiff = image.tiffRepresentation,
              let bitmap = NSBitmapImageRep(data: tiff),
              let jpeg = bitmap.representation(using: .jpeg, properties: [.compressionFactor: 0.84]) else {
            fatalError("Cannot render \(path) page \(number)")
        }
        let temporary = directory.appendingPathComponent(".\(file).jpg")
        try jpeg.write(to: temporary)
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/opt/homebrew/bin/cwebp")
        process.arguments = ["-quiet", "-q", "82", temporary.path, "-o", target.path]
        try process.run()
        process.waitUntilExit()
        try FileManager.default.removeItem(at: temporary)
        if process.terminationStatus != 0 { fatalError("cwebp failed for \(target.path)") }
        rendered += 1
    }
    print("\(code): \(files.count) source pages ready")
}
print("Rendered \(rendered) new pages")
