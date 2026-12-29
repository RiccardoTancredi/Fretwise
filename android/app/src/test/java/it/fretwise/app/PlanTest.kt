package it.fretwise.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.LocalDate
import java.time.ZonedDateTime

class PlanTest {
    private fun plan(items: String, due: String = "{}") = Plan.from("""{"on":true,"hour":19,"day":"2026-12-29","items":[$items],"due":$due}""")!!
    private val today = LocalDate.parse("2026-12-29")

    @Test fun `it rings today, or tomorrow once the hour has passed`() {
        val p = plan("")
        assertEquals("2026-12-29T19:00+01:00[Europe/Madrid]", p.next(ZonedDateTime.parse("2026-12-29T18:59+01:00[Europe/Madrid]")).toString())
        assertEquals("2026-12-30T19:00+01:00[Europe/Madrid]", p.next(ZonedDateTime.parse("2026-12-29T19:00+01:00[Europe/Madrid]")).toString())
        // the clocks change on 28 March 2027: still seven in the evening
        assertEquals("2027-03-28T19:00+02:00[Europe/Madrid]", p.next(ZonedDateTime.parse("2027-03-27T20:00+01:00[Europe/Madrid]")).toString())
    }

    @Test fun `it says only what is left`() {
        val p = plan("""{"name":"Guitar","done":1,"goal":1},{"name":"Read music","done":5,"goal":20}""", """{"2026-12-29":1}""")
        assertEquals("Not done yet today", p.message(today)!!.title)
        assertEquals("Read music (5/20)\n1 word due", p.message(today)!!.body)
        assertEquals("Guitar · Read music (0/20)\n1 word due", p.message(today.plusDays(3))!!.body)
    }

    @Test fun `nothing left, no reminder`() {
        assertNull(plan("""{"name":"Guitar","done":2,"goal":1}""").message(today))
        assertEquals("Words to review", plan("""{"name":"Guitar","done":2,"goal":1}""", """{"2026-12-29":3}""").message(today)!!.title)
    }

    @Test fun `a broken plan is no plan`() = assertNull(Plan.from("{"))
}
