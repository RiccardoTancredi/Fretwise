package it.fretwise.app

import java.net.URI

/** Which addresses open inside the app. Everything else goes to the browser. */
class Site(val start: String) {
    private val home = URI(start)

    /** The scheme, host and port: the only pages that may talk to the app's Kotlin side. */
    val origin: String = "${home.scheme}://${home.authority}"

    fun isSite(url: String): Boolean {
        val u = parse(url) ?: return false
        return u.scheme == home.scheme && u.authority == home.authority && u.path.orEmpty().startsWith(home.path)
    }

    /**
     * Besides the site, only Lichess's approval page: it comes back to the site with a code that
     * the page waiting inside the app has to receive. The steps after it (its own sign-in) stay here too.
     */
    fun opensInApp(url: String, current: String?): Boolean {
        if (isSite(url)) return true
        val u = parse(url) ?: return false
        if (!isLichess(u)) return false
        return u.path.orEmpty().startsWith("/oauth") || current?.let(::parse)?.let(::isLichess) == true
    }

    private fun isLichess(u: URI) = u.scheme == "https" && u.authority == "lichess.org"

    private fun parse(url: String): URI? = runCatching { URI(url) }.getOrNull()
}
