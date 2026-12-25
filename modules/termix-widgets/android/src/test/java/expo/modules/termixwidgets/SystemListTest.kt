package expo.modules.termixwidgets

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class SystemListTest {
  private val json = """
    {"version":1,"snippets":[],"hosts":[
      {"id":1,"name":"nas","subtitle":"root@10.0.0.1","url":"termix-mobile://widget/connect?hostId=1"},
      {"id":2,"name":"web","subtitle":"","url":"termix-mobile://widget/connect?hostId=2"},
      {"name":"no id","url":"x"}
    ]}
  """

  @Test
  fun readsTheHostsTheAppWrote() {
    val hosts = SystemList.parse(json)
    assertEquals(listOf("nas", "web"), hosts.map { it.name })
    assertEquals("termix-mobile://widget/connect?hostId=2", hosts[1].url)
  }

  @Test
  fun anythingElseIsNoHosts() {
    assertEquals(emptyList<SystemHost>(), SystemList.parse(null))
    assertEquals(emptyList<SystemHost>(), SystemList.parse("not json"))
    assertEquals(emptyList<SystemHost>(), SystemList.parse(json.replace("\"version\":1", "\"version\":2")))
  }

  @Test
  fun theTileUsesTheChosenHostUntilItIsRemoved() {
    val hosts = SystemList.parse(json)
    assertEquals("web", SystemList.tileHost(hosts, 2)?.name)
    assertNull(SystemList.tileHost(hosts, SystemList.NO_HOST))
    assertNull(SystemList.tileHost(hosts.filter { it.id != 2 }, 2))
  }
}
