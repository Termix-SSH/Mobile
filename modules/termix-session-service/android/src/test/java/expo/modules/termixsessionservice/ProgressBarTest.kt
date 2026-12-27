package expo.modules.termixsessionservice

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ProgressBarTest {
  @Test
  fun noBarWithoutATransfer() {
    assertNull(progressBar(NO_TRANSFER))
  }

  @Test
  fun percentAndUnknownSize() {
    assertEquals(Bar(100, 42, false), progressBar(42))
    assertEquals(Bar(100, 100, false), progressBar(140))
    assertEquals(Bar(0, 0, true), progressBar(UNKNOWN_SIZE))
  }
}
