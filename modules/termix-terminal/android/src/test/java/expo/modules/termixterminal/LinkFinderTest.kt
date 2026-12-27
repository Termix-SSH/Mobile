package expo.modules.termixterminal

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class LinkFinderTest {
  @Test
  fun findsTheAddressUnderTheTap() {
    val line = "see https://termix.site/docs for more"
    assertEquals("https://termix.site/docs", LinkFinder.findInText(line, 4))
    assertEquals("https://termix.site/docs", LinkFinder.findInText(line, 27))
    assertNull(LinkFinder.findInText(line, 2))
    assertNull(LinkFinder.findInText(line, 29))
  }

  @Test
  fun dropsSentencePunctuation() {
    assertEquals("http://a.b/c", LinkFinder.findInText("go to http://a.b/c.", 8))
    assertEquals("http://a.b/c", LinkFinder.findInText("(http://a.b/c)", 3))
  }

  @Test
  fun keepsBracketsThatBelongToTheAddress() {
    val url = "https://en.wikipedia.org/wiki/Bash_(Unix_shell)"
    assertEquals(url, LinkFinder.findInText(url, 5))
  }

  @Test
  fun addsHttpsToWww() {
    assertEquals("https://www.termix.site", LinkFinder.findInText("www.termix.site", 0))
  }

  @Test
  fun wideCharactersTakeTwoColumns() {
    // "日" fills columns 0 and 1, so the address starts at column 3.
    val cells = listOf("日", "", " ") + "https://x.y".map { it.toString() }
    assertEquals("https://x.y", LinkFinder.find(cells, 3))
    assertNull(LinkFinder.find(cells, 1))
  }

  private fun screen(width: Int, vararg lines: String) =
    lines.map { line -> line.padEnd(width).map { it.toString() } }

  @Test
  fun followsALongAddressOverTheRows() {
    val rows = screen(20, "$ echo https://a.b/c", "defghijklmnopqrstuvw", "?q=1 done")
    val url = "https://a.b/cdefghijklmnopqrstuvw?q=1"
    assertEquals(url, LinkFinder.findInRows(rows, 0, 10))
    assertEquals(url, LinkFinder.findInRows(rows, 1, 5))
    assertEquals(url, LinkFinder.findInRows(rows, 2, 3))
    assertNull(LinkFinder.findInRows(rows, 2, 6))
    assertNull(LinkFinder.findInRows(rows, 0, 2))
    assertNull(LinkFinder.findInRows(rows, 3, 0))
  }

  @Test
  fun anAddressEndsWhereTheRowDoes() {
    assertEquals("http://a.b/c", LinkFinder.findInRows(screen(20, "http://a.b/c", "next"), 0, 3))
    val two = screen(12, "http://a.b/c", "http://d.e/f")
    assertEquals("http://a.b/c", LinkFinder.findInRows(two, 0, 3))
    assertEquals("http://d.e/f", LinkFinder.findInRows(two, 1, 3))
  }

  @Test
  fun aFrameAroundTheTextIsNotPartOfTheAddress() {
    val rows = screen(14, "│http://a.b/c│", "│more         │")
    assertEquals("http://a.b/c", LinkFinder.findInRows(rows, 0, 3))
  }
}
