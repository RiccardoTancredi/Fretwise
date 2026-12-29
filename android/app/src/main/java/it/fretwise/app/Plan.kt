package it.fretwise.app

import org.json.JSONObject
import java.time.LocalDate
import java.time.ZonedDateTime

/**
 * What the site last said about the daily reminder: whether it is on, its hour, what was practised on [day],
 * and how many words will be due on each of the next days.
 */
class Plan(val on: Boolean, val hour: Int, private val day: String, private val items: List<Item>, private val due: Map<String, Int>) {
    class Item(val name: String, val done: Int, val goal: Int)
    class Message(val title: String, val body: String)

    /** Today at the chosen hour, or tomorrow once it has passed. */
    fun next(now: ZonedDateTime): ZonedDateTime {
        val today = now.toLocalDate().atTime(hour, 0).atZone(now.zone)
        return if (today.isAfter(now)) today else now.toLocalDate().plusDays(1).atTime(hour, 0).atZone(now.zone)
    }

    /** What is left to do, or null when everything is done. The counts of an earlier day start again from zero. */
    fun message(today: LocalDate): Message? {
        val done = { i: Item -> if (day == today.toString()) i.done else 0 }
        val left = items.filter { done(it) < it.goal }.map { if (it.goal > 1) "${it.name} (${done(it)}/${it.goal})" else it.name }
        // after the last day known, at least the words of that day are still waiting
        val words = due[today.toString()] ?: due.maxByOrNull { it.key }?.takeIf { it.key < today.toString() }?.value ?: 0
        if (left.isEmpty() && words == 0) return null
        val lines = listOfNotNull(
            left.joinToString(" · ").ifEmpty { null },
            if (words > 0) "$words ${if (words == 1) "word" else "words"} due" else null)
        return Message(if (left.isEmpty()) "Words to review" else "Not done yet today", lines.joinToString("\n"))
    }

    companion object {
        fun from(json: String): Plan? = runCatching {
            val o = JSONObject(json)
            val items = o.getJSONArray("items")
            val due = o.getJSONObject("due")
            Plan(o.getBoolean("on"), o.getInt("hour").coerceIn(0, 23), o.getString("day"),
                (0 until items.length()).map(items::getJSONObject).map { Item(it.getString("name"), it.getInt("done"), it.getInt("goal")) },
                due.keys().asSequence().associateWith(due::getInt))
        }.getOrNull()
    }
}
