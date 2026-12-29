# The first reply to someone who asks about a piece

The words Adrian accepted on 25 December 2026 (canon W21). `functions/api/_lib/firstReply.js`
sends them when someone asks to buy a piece; the pull request that carries it waited for his
own separate yes to sending.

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

## How it is sent

`functions/api/inquire.js` sends it after his own copy has gone out, from the same address,
with replies going to hello@adrianrasmussen.com. A failed reply never fails the request
itself. One address gets three a day at most, and a name that is not plainly a name is left
out, so the form cannot be used to write to strangers. It is written for a piece; a
commission request needs its own words and gets none. The subject line, "About [piece]", is
not his: it only names the piece.
