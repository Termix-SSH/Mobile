package expo.modules.termixwidgets

import android.app.Activity
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.TextView

/** One row of a host picker. */
internal data class HostOption(
  val hostId: Int,
  val name: String,
  val subtitle: String
)

internal class HostOptionAdapter(
  private val activity: Activity,
  private val options: List<HostOption>,
  private val selectedHostId: Int,
  private val accentColor: Int,
  private val chrome: Chrome
) : BaseAdapter() {
  override fun getCount(): Int = options.size

  override fun getItem(position: Int): Any = options[position]

  override fun getItemId(position: Int): Long = options[position].hostId.toLong()

  override fun getView(position: Int, convertView: View?, parent: ViewGroup?): View {
    val view = convertView ?: activity.layoutInflater.inflate(
      R.layout.termix_widget_configure_row,
      parent,
      false
    )
    view.setBackgroundResource(chrome.card)
    val option = options[position]

    val name = view.findViewById<TextView>(R.id.termix_configure_row_name)
    val selected = option.hostId == selectedHostId
    name.text = if (selected) "${option.name}  ✓" else option.name
    name.setTextColor(if (selected) accentColor else chrome.fg)

    val subtitle = view.findViewById<TextView>(R.id.termix_configure_row_subtitle)
    subtitle.text = option.subtitle
    subtitle.setTextColor(chrome.dim)
    subtitle.visibility = if (option.subtitle.isEmpty()) View.GONE else View.VISIBLE

    return view
  }
}
