import XCTest

/// The screen stays open after the test, so the capture can take its picture.
final class LockScreen: XCTestCase {
  func testPullDown() {
    XCUIDevice.shared.press(.home)
    let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    XCTAssertTrue(springboard.wait(for: .runningForeground, timeout: 20))
    let top = springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.2, dy: 0.0))
    let middle = springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.2, dy: 0.8))
    top.press(forDuration: 0.1, thenDragTo: middle)
    XCTAssertTrue(springboard.staticTexts["Termix"].firstMatch.waitForExistence(timeout: 10))
  }
}
