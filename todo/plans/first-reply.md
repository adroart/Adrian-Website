# The first reply to someone who writes to Adrian

The words he accepted (canon W21). `functions/api/_lib/firstReply.js` sends them, on his yes
of 29 December 2026.

## When someone asks to buy a piece

Accepted 25 December 2026.

> Hello [name],
>
> Thank you for asking about [piece]. Your note has reached me, and I read each one myself.
>
> I'll write back within a few days to tell you if it is available, what it costs, and how
> it would travel to you. Nothing is reserved or owed until we have both said yes.
>
> If you like, tell me where you imagine it living.
>
> Adrian

## When someone asks for a commission or a piece for their place

Accepted 29 December 2026. Every sentence comes from the letter above or from what the
Commission page already said after sending.

> Hello [name],
>
> Your note has reached me, and I read each one myself.
>
> I'll be in touch within a few days. If the project feels like a fit, we'll schedule a call
> to talk it through.
>
> Adrian

## How it is sent

`functions/api/inquire.js` sends it after his own copy has gone out, from the same address,
with replies going to hello@adrianrasmussen.com. A failed reply never fails the request
itself. One address gets three a day at most, and a name that is not plainly a name is left
out, so the form cannot be used to write to strangers. The subject line is "About [piece]",
which only names the piece, or his own "Your note has reached me".
