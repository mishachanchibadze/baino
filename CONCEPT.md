# Taste — the concept

Living document. The product thesis, the constraints, and the ideas already
ruled out. Read this before proposing changes to how the economy works.

## What Taste is

A Nostr client where AI-generated art is monetised by the people with taste.
Generation is cheap and infinite; judgement is scarce. The economy is meant to
pay for the scarce half.

Every social platform runs on trends. On all of them the trend is set by people
who scrolled — a free signal, which is why it is worthless and gameable. On
Taste the trend is set by the people who **paid** for it. The trend is literally
where the money went.

Tagline: *Create with AI. Curate what's good. Let the economy flow.*

## The three transactions

Everything runs on sats (Cashu ecash, NIP-60/61 nutzaps). There are exactly
three verbs:

| Verb | Who pays | What happens |
|---|---|---|
| **gen** | the artist | sats → compute. AI generates work. |
| **zap** | a buyer | sats → the artist, and the zapped work's theme gains weight in **the trend** |
| **boost** | the artist | sats → visibility. Their work ranks higher. |

A zap does **not** buy the work. It buys *direction* — a say in what the network
generates next.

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

Trends pass the rule because the thing bought does not exist yet.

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
- **A brief market (buyers post bounties, artists compete).** Economically
  sound, but it turns a social feed into a marketplace. The gesture becomes a
  transaction with a deadline instead of a tap on something you liked. Trends
  achieve the same funding loop while keeping the product ambient and social.

## The mechanism: you set a trend by zapping

```
zaps land on work people actually like
        ↓
those pieces' themes accumulate weight  →  THE TREND
        ↓
artists gen against the trend (paying sats for compute)
        ↓
new work, on-trend, competing for attention
        ↓
zaps land again → the trend drifts
```

**The trend is derived from the work, not declared by the zapper.** Nobody names
a topic when they zap — that is friction and it invites tag-stuffing. You zap
what you like; what you like becomes the trend. Gemini reads the top-zapped
pieces and articulates the emergent trend in language:

> *This week Taste is drifting toward: rain-soaked neon, empty interiors, the
> colour of old paper.*

This is what `TasteDigest` becomes. Not a summary feature — the platform's
voice, and the brief artists work against.

Because it is bottom-up it self-corrects: an off-trend piece that gets zapped
hard *becomes* the new trend. Nothing is decreed.

### The price ladder

- **Small zap** — add weight to a trend that already exists.
- **Large zap** — **found** a new trend. Name it. Credited to you.

Founding is the high-value act, and it is patronage in its oldest form: the
patron never bought the painting, they caused it. It also bootstraps a cold
network from inside the mechanic — one person with enough sats can start a
movement on an empty feed.

### Open sub-questions

- How is a piece's theme extracted — Gemini, artist tags, or both?
- Trend lifetime: continuous decay, or a visible clock (daily / weekly rounds)?
- How many trends live at once? Micro-trends beat one global trend (see risks).
- What does founding a trend cost, and is the name moderated?
- Does `boost` interact with trends, or stay pure visibility? (Pure, probably —
  letting sats buy trend-setting power directly would sell cultural direction.)

## Risks

- **Collective action.** If one zap moves the trend by 2%, free-riding is
  rational. Counter with *small, winnable* micro-trends a modest zap can
  genuinely tip, and by showing contribution concretely — "you are 12% of this
  trend." Diffuse influence does not motivate; visible causation does.
- **Homogenization.** Trends could collapse everyone into the same image, which
  is the opposite of taste. Keep trends **evocative, not prescriptive** — a
  mood, a palette, a feeling, never a subject. "The colour of old paper" leaves
  room; "lighthouses" does not. Prompt Gemini hard for the former.

## Constraints to respect

- **Health metric: zaps-in must exceed gen-spend.** Artists pay real sats for
  compute. If they burn more than they earn they leave and the feed dies. Check
  every design decision against this ratio — it is the one thing that can kill
  the platform quietly.
- **Ranking must not be purchasable as taste.** `boost` is legitimate as
  advertising, but if boosted sats and earned sats are summed into one score,
  the ranking rewards capital rather than judgement. Keep them distinct.
- **Never pay early backers out of later buyers' money.** That turns the
  incentive from "spot what is good" into "spot what others will chase", and it
  makes late entrants the product. Any early-backer reward stays reputational.
- **Don't rank curators or collectors algorithmically.** A leaderboard over
  taste recreates the feed problem and collapses back into pay-to-rank.
