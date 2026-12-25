# The first reply to someone who asks about a piece

The words Adrian accepted on 25 December 2026 (canon W21). Nothing sends them: today a
person who asks hears nothing until Adrian writes to them himself. Sending this
automatically needs his own separate yes.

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

## If he says yes to sending it

`functions/api/inquire.js` already has the person's name, email and the piece. Send it after
his own copy has gone out, from the same address, with replies going to
hello@adrianrasmussen.com. A failed reply must never fail the request itself. It is written
for a piece; a commission request needs its own words.
