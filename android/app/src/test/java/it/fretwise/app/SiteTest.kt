package it.fretwise.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SiteTest {
    private val site = Site("https://riccardotancredi.github.io/Fretwise/")

    @Test fun `the site stays in the app`() {
        assertEquals("https://riccardotancredi.github.io", site.origin)
        assertTrue(site.isSite("https://riccardotancredi.github.io/Fretwise/"))
        assertTrue(site.isSite("https://riccardotancredi.github.io/Fretwise/?code=abc&state=x"))
    }

    @Test fun `look-alikes and other projects do not`() {
        for (url in listOf(
            "http://riccardotancredi.github.io/Fretwise/",
            "https://riccardotancredi.github.io/Other/",
            "https://riccardotancredi.github.io.evil.com/Fretwise/",
            "https://riccardotancredi.github.io@evil.com/Fretwise/",
            "https://evil.com/https://riccardotancredi.github.io/Fretwise/",
            "javascript:alert(1)", "not a url", "",
        )) assertFalse(url, site.opensInApp(url, site.start))
    }

    @Test fun `linking Lichess happens in the app, its puzzles open in the browser`() {
        assertTrue(site.opensInApp("https://lichess.org/oauth?response_type=code", site.start))
        assertTrue(site.opensInApp("https://lichess.org/login?referrer=/oauth", "https://lichess.org/oauth?response_type=code"))
        assertFalse(site.opensInApp("https://lichess.org/training/abc12", site.start))
        assertFalse(site.opensInApp("https://lichess.org.evil.com/oauth", site.start))
    }

    @Test fun `a picture's page with odd characters goes to the browser`() {
        assertFalse(site.opensInApp("https://commons.wikimedia.org/wiki/File:A \"b\" [c].jpg", site.start))
    }
}
