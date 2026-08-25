# Taste — the concept

Living document. The product thesis, the constraints, and the ideas already
ruled out. Read this before proposing changes to how the economy works.

## What Taste is

A Nostr client where AI-generated art is monetised by the people with taste.
Generation is cheap and infinite; judgement is scarce. The economy is meant to
pay for the scarce half.

Tagline: *Create with AI. Curate what's good. Let the economy flow.*

## The three transactions

Everything runs on sats (Cashu ecash, NIP-60/61 nutzaps). There are exactly
three verbs, and they are considered settled:

| Verb | Who pays | What happens |
|---|---|---|
| **gen** | the artist | sats → compute. AI generates work. |
| **zap** | a buyer | sats → the artist. |
| **boost** | the artist | sats → visibility. Their work ranks higher. |

`gen` and `boost` are stable. **What a `zap` actually buys is the open
question** — see below.

## The central problem

Why would anyone pay for AI-generated work that is free to copy?

### The rule

**Anything recoverable from the published image cannot be sold.**

Use this to kill bad ideas fast. If the buyer could obtain it by saving the
JPEG, it is not a product. What remains sellable is only:

- **Time** — what happened before (who backed it first) or what happens next
  (work that does not exist yet). Neither is copyable: one is spent, one is
  unmade.
- **Identity** — whose name is attached. Not information, so not copyable.

### Ruled out, and why

Do not re-propose these without addressing the specific objection.

- **Selling the prompt.** Self-destructs on first sale. Once revealed it is
  infinitely copyable, and it is largely recoverable from the image anyway.
- **Selling the style.** Defeated in one click: paste the published image into
  any image-to-image generator and the style comes with it. Publishing an
  example gives the style away. This is extraction, not approximation — there
  is no defence.
- **Curating other people's work.** Misreads the model. The artist here *is*
  the prompter; taste is expressed in generating, not in selecting from a pool
  of others' output.
- **Reputation-only rewards (a collector leaderboard).** Too thin to move real
  money, and worthless at cold start when there is no audience to be reputable
  to. A ranking is only meaningful if money is already flowing through it.

## Current candidate — NOT decided

The published image is not inventory. **It is a résumé.** Copying an artist's
portfolio does not get you their judgement applied to *your* idea.

So a zap may be better understood as *"point your taste at my idea"* — a
micro-commission. The pain being sold against is real and widespread: most
people have ideas and cannot get a model to render them well. AI makes
commissions instant and cheap (hundreds of sats, ninety seconds) in a way that
was never physically possible before.

The stronger variant under discussion is a **brief market**: a buyer posts a
brief with a sat bounty, artists compete by generating, the buyer picks a
winner, losing entries go public as free slop. Its appeal is that nobody ever
pays for slop — slop is the exhaust — and one buyer with a bounty can bootstrap
the network without an existing audience.

Neither is settled. The open question is still what a zap buys.

## Constraints to respect

- **Ranking must not be purchasable as taste.** `boost` is legitimate as
  advertising, but if boosted sats and earned sats are summed into one score,
  the ranking rewards capital rather than judgement. Keep them distinct.
- **Never pay early backers out of later buyers' money.** That turns the
  incentive from "spot what is good" into "spot what others will chase", and it
  makes late entrants the product. Any early-backer reward stays reputational.
- **Don't rank curators or collectors algorithmically.** A leaderboard over
  taste recreates the feed problem and collapses back into pay-to-rank.
