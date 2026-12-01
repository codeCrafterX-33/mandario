import Foundation
import PDFKit

let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
let rows = try JSONSerialization.jsonObject(with: Data(contentsOf: root.appendingPathComponent("docs/hsk134-audit/hsk34-source-map.json"))) as! [[String: Any]]
let sourceRoot = "/Users/codecrafterx/Desktop/HSK RESOURCES/真题"
for row in rows {
    let code = row["code"] as! String
    let level = row["level"] as! Int
    let folder = row["folder"] as! String
    let name = row["questionPdf"] as! String
    let file = "\(sourceRoot)/HSK\(level)级真题 32套/\(folder)/\(name)"
    guard let pdf = PDFDocument(url: URL(fileURLWithPath: file)) else { fatalError("Cannot open \(file)") }
    let pages = (0..<pdf.pageCount).map { ["number": $0 + 1, "text": pdf.page(at: $0)?.string ?? ""] as [String: Any] }
    let object: [String: Any] = ["code": code, "pages": pages]
    let data = try JSONSerialization.data(withJSONObject: object)
    print(String(data: data, encoding: .utf8)!)
}
