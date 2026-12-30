# From testers to everyone on Google Play

An Android build reaches everyone in six steps, and one build at a time is on its way.
`android-release.yml` runs each step from merged `main`: dispatch it with `version`, `build` (the upload run's number) and `move`.
`scripts/android-release-steps.ts` refuses a step out of order and says what is missing.
It reads Google Play's own tracks, so a step done in Play Console counts.

## What starts a build

- An iPhone version submitted for App Store review starts an Android build by itself, once the submission is sent.
- A crash fix starts at once.
- A view-breaking desktop release asks for an Android build first (`docs/alpha.md`, "The phone goes first").

Nothing starts while the last build is on its way to everyone, or when nothing changed for Android since that build.

## The steps

| Step | Who | What | How long |
| --- | --- | --- | --- |
| 1 · Upload | The crew | Dispatch with `move` `none`; every Android check and the join on Android 10 through 15 run first | About half an hour |
| 2 · To testers | The crew | `closed`, with `things_to_try`; once Google approves it, `publishable`, Publish in Play Console, then `soaking` | Google's review: 9 to 53 minutes so far |
| 3 · Tell testers | The crew | One message asking testers to update now, and `production` in the same hour | Google reviews it while testers use it |
| 4 · One day with testers | The crew | A check reads crashes, freezes and reports every hour | 24 hours; 6 for a fix alone |
| 5 · Publish | The captain | A card with the testers' result and what is missing, if anything; then `publishable` with `captain_choice`, and Publish in Play Console | The captain's click |
| 6 · Everyone | The crew | The check runs hourly for a day, then each morning | Five days, which hold up nothing |

Every build goes to testers without asking.
The captain signs in to Play Console when it asks; the crew presses Publish there, for everyone only after the captain's choice.
The message in step 3 goes once to the testers' Google Group and once to Discord,
and names the same three things as the build's What's new text,
which `closed` writes from `things_to_try`: three things separated by `|`.
Testers report in `infinitary-feedback` on Discord, or in Play's private tester feedback.

Google gives no time for when testers got a build, so its time with them counts from the first `soaking` request that passed.
Send `soaking` as soon as Publish is pressed.

**A fix alone** is the stopped build's source plus one commit, compared by the two builds' `android-v` tags.
An upload that failed made no tag and changes nothing here.
Name the stopped build in `replaces` on `closed` and on `publishable`; any other replacement waits the full day.

## Pass and stop

A build passes with one full day with testers, 25 phones that used it, at least one each on Android 16 and 17, and no new crash, freeze or blocking report.
The card in step 5 comes when the day ends either way, and names what is missing.
`publishable` with `captain_choice` `publish` checks the time, the review and the order; it cannot read phones or crashes, so the card names those.
`publish-before-testers-time` records that the captain accepted a shorter time with testers.

A build stops when:

- with testers, one phone has a new crash or freeze, or someone cannot open the app, join, answer or send;
- in public, two people have a new crash, until Google shows rates; after that, 1.09% of people have a crash or 0.47% a freeze.

## When a build must stop

1. **Halt it.**
   Request `halted`: phones that have the build keep it, and everyone else gets the version before.
   A public build is halted at once, and the captain is told.
2. **If the request is refused**, press Halt on the release in Play Console.
   Google refuses a halt while it reviews something, and may refuse one when the track has no earlier published build.
   The stop counts from the request either way: no later step takes that build further.
   Request `halted` again once Google decides, which takes the build out of whatever still waits for Publish.
3. **Fix it on that same version**, so the build holds the fix alone.
4. **Send the fix** with `closed` and `replaces`.
   This is the one request that cancels a review Google is running, since the stopped build's own is in its way (`docs/android/play-commits-in-review.md`).
   It also takes the stopped build out of the public review.
5. **Wait six hours with testers**, while Google reviews the fix for everyone, then the captain chooses Publish.

If the testers' day ends before a fix is ready, the captain chooses to wait or to publish with the fault named.
Request `resumed` only when the captain asks for it.
A build resumed in Play Console after a `halted` request needs a `resumed` request too, which records it.

## Publish in Play Console

Managed publishing stays on, so an approved change to the closed test or production reaches nobody until Publish is pressed.
No API presses it or tells whether Managed publishing is on, so read both in Play Console, Publishing overview.
Publish sends every approved change at once:

- Press it only after a `publishable` request says it may be pressed.
- `closed` and `production` each send the store listing with the build, and the listing has no testers' version.
  Before the testers' Publish, take the listing out, so the overview lists that build alone.
  It then waits under the changes not yet sent for review: leave it there, and `production` sends it again.
  At everyone's Publish, the listing sent with the build goes with it.
- When the overview lists anything else, take that out first.
- When a build waits for Send for review, press that: Google reviews nothing before it.
  Never press it for the listing alone, since Google refuses `production` and a halt while it reviews anything.

Google does not say whether a halt or a resume also waits for Publish.
Read it in Play Console at the first real halt, and write the answer here.
If one waits, press Publish with only it listed; for a resume, only when no `halted` request came after it.
When Google gives new phones a build that was stopped earlier, the `halted` request says so: pause that track in Play Console until the fix is out.

## A dry run

```sh
MODE=closed ANDROID_VERSION=0.3.1 VERSION_CODE=20 THINGS_TO_TRY='One|Two|Three' node scripts/android-release.ts dry-run
```

It prints every request the step sends to Google Play, needs no credentials and opens no connection.
`REPLACES` and `CAPTAIN_CHOICE` stand for the inputs `replaces` and `captain_choice`.

`node scripts/android-play-handover.ts steps` runs every step's real command against a stand-in for Play,
and `tests/android-release-steps.test.ts` tries every order of nine events on them, from a new build and from a public one.
