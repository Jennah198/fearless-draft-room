# How AI tools helped build this

Working notes, to be turned into the final write-up. Each entry says which tool
did what, what was kept, and what had to be corrected.

## The Fearless rules

- **Tool:** an AI coding assistant outside the IDE. Not Junie.
- **Asked for:** a data model and a tested module for the locking rules.
- **Decided along the way:** locks are worked out from the games each time, never
  stored, so correcting game one can't leave a stale lock in game four.
- **Checked by:** unit tests for all four Fearless modes.

## With Junie in WebStorm

Nothing yet. For each task, note the prompt, what Junie changed, and what was
fixed by hand.
