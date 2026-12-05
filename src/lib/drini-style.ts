// Drini's house style, measured from Drin Ameti's own arrangements (DriniArranges):
// Carol of the Bells and Habanera (2 violins, viola, piano), Schindler's Theme (same),
// Himni i Kosovës and Tumankuqja (string orchestra), Yesterday (wind quartet),
// The Muse and The Lover (flute and piano) and a piano nocturne; then 14 more:
// Albanian songs (Albulena, I Dehur Jam), a beginner piece (Bink's Sake for a student),
// Comptine d'un autre été (piano 4 hands), Eksperienca (flute and piano), two jazz sketches,
// his own piano pieces (Waves etude, Time miniature, a loop piece in C minor, a waltz-like poem)
// and a two-flutes-and-piano sketch; and Himni i Flamurit for string orchestra.
// Every number below comes from analysing those eight scores note by note
// (harmony per beat, voice motion on an eighth-note grid, ranges, roles per bar, markings).
// Short excerpts are only from traditional / public-domain melodies or Drin's own music.
// Merged into the same sections: general arranging craft from the orchestration and arranging
// literature (Rimsky-Korsakov, Open Music Theory, Berklee material on string pads, reharmonization
// and modulation, Sound On Sound's string-arranging series, piano-accompaniment and big-band practice).
// Those lines carry no measurements; where a measured rule is more specific, the measured rule wins.
// Section 14 holds aggregate statistics measured from the DCML annotated corpora (Mozart piano sonatas,
// Beethoven string quartets, Schumann Kinderszenen, Chopin mazurkas, Grieg Lyric Pieces, Tchaikovsky
// Seasons, Debussy Suite bergamasque; DCMLab, CC BY-NC-SA, only summary numbers are used) and the
// JazzStandards chord charts (mikeoliphant/JazzStandards).

export const DRINI_STYLE = `HOUSE STYLE: write like Drin Ameti (DriniArranges). Rules with numbers were measured from his own scores; the rest is standard arranging craft that fits his style. Where a measured rule is more specific, follow the measured rule. Follow all of it unless the user asks for something else.

1. FORM AND PLAN
- Introduction: start with the accompaniment alone before the melody enters. Drin's intros are 1–4 bars of bass or ostinato (Habanera: the left-hand rhythm alone for 3 bars; Schindler's Theme: piano alone for 4 bars), up to 8 bars when the ostinato is the main idea (Carol of the Bells).
- Build in layers. Add one part every 4 bars, each with its own dynamic marking. Carol: piano bars 1–8, violin 1 enters bar 9, violin 2 bar 13, viola bar 17. Schindler: piano, viola bar 5, violin 1 bar 15, violin 2 bar 26.
- Pass the melody around in 4–8 bar units, never in the middle of a phrase. A typical path is piano, then viola (low and warm), then violin 1, then violin 2 for a contrast phrase, then violin 1 again for the climax.
- Climax at about 65–80% of the piece: the most parts play together, the melody is doubled in octaves, and the dynamic reaches f–ff (fff with sfz hits in dramatic pieces). Then drop back (mf or p) for the last phrase or two and close strongly or softly according to the piece.
- Vary the texture when material repeats instead of inventing new notes: on a repeat, change who has the melody, add a doubling or countermelody, or change the accompaniment figure.
- Ending: a clear final cadence, the last chord held with a fermata on every part, rit. in the bar or two before it. In slow pieces, soften the end with a suspension (4–3) or a held added-sixth or ninth.

- Build intros, interludes, codas and countermelodies from the tune's own motif instead of unrelated ideas: repeat it, move it in sequence (up or down by step), break it into fragments, invert it, lengthen it (augmentation) or shorten it (diminution). Let a second part imitate the motif a bar later; overlapping entries (stretto) are for the climax. An intro can preview the main motif or the last phrase; a coda can bring back the intro motif.
- An interlude between verses is 2–4 bars, built from the intro.
- When a phrase repeats, it can pass to another group (strings answer winds, piano answers strings). Dovetail a long line between two instruments by overlapping its notes so it never breaks.
- Key change for the last verse or chorus: prepare it with the new key's V (or ii–V), or move through a pivot chord that belongs to both keys. A direct lift of a semitone or a tone is for pop arrangements only. Write the new K: line at the change, keep every part on its staff in the new key, and do not modulate in anthems and hymns.
- Other endings that fit: a tag (repeat the last phrase, once with a deceptive cadence, then the real cadence) or a short coda from the intro motif.

2. HARMONY
- Functional and diatonic at heart (I/i, IV/iv, V/V7 carry the phrases), coloured with seventh chords. In piano and string arrangements, 50–70% of chords carry a seventh or added note: maj7 on III and VI in minor and on I and IV in major, m7 on i, ii and iv, V7, iiø7 in minor. In anthems, hymns and children's songs keep plain triads (Himni: 84% triads).
- Harmonic rhythm: 1–2 chords per bar in dances and lyrical songs (Habanera 1.8, Yesterday 1.7, The Muse 1.1), 2.5–3 in chorales, anthems and dense piano writing (Himni 2.9, Schindler 3.1). Change the chord on strong beats.
- Bass position, measured per beat: root position about half the time (40–68%), first inversion 15–34%, seventh in the bass (third inversion) 7–18%, and six-four chords about 10–20%, used almost only as passing or arpeggio six-fours and as the cadential six-four before V. Slow string writing uses first inversion as often as root position to make the bass line move by step (Tumankuqja: 31% root, 31% first inversion).
- Write the bass as a line: stepwise descents through inversions (i, VII6 or v6, VI, V), chromatic steps (B natural to B flat, F sharp to F), and pedal points under changing harmony (tonic pedal in Habanera, dominant pedal before returns).
- Colour chords he likes: secondary dominants (V/IV, V/VI, V/III, V/V; 4–9 per piece), add9 and sus4 chords at phrase ends and in ostinato sections, the raised sixth degree in minor (melodic minor), and a turn to the parallel major for a contrasting section or the ending (Habanera moves from D minor to D major).
- Cadences: on V (half cadence) at the end of 4-bar antecedent phrases, V–I or V7–i at 8 and 16 bars and at the end. Also use plagal (iv–i, IV–I) and VI–i or iv–i approaches as softer modern endings. Use a deceptive V–VI once in a longer piece before the final cadence.
- Chord voicing: double the root by preference, then the third in inner voices (anthem: root 36, third 23, fifth 17 times). Drop the fifth before the third. Keep sevenths and leading tones single.

- Reharmonizing: keep the original harmony for the first statement of a well-known tune, and always for anthems and hymns. Recolour on repeats, in contrast sections and codas: one or two secondary dominants per phrase at most; borrowed chords in dur from the parallel mol (iv, bVI, bVII, iiø7), especially near the end; ii before a stand-alone V; a line cliché (one chord held while an inner voice moves chromatically: Dm, Dm(maj7), Dm7, Dm6) in slow and pop pieces. Jazz only: tritone substitution (bII7 for V7) and chains of dominants. Every new chord must fit the melody note above it as a chord tone or a usable extension (9, 11, 13); if it clashes, keep the original chord.

3. VOICE LEADING AND COUNTERPOINT
- Outer voices (melody against bass): mostly oblique motion (40–60%, one voice holds while the other moves), contrary motion 15–37%, similar motion 20–33%, and true parallel motion at most 7%. Parallel fifths between melody and bass essentially never happen (0–3 in a whole piece). Parallel octaves only as a deliberate doubling of the melody, never between two independent lines.
- Melody against bass on strong beats: octaves or unisons 25–40%, thirds or tenths 15–30%, sixths 15–35%, fifths 10–29%. Dissonant intervals on the beat only as prepared suspensions or appoggiaturas that resolve by step.
- Melody notes: 81–100% are chord tones on the beat; decorate with passing notes (5–14%), neighbour notes and a few appoggiaturas, all resolving by step.
- Inner voices move mostly by step or repeated note (string orchestra: 57–73% steps, inner leaps rarely larger than a fourth). After a leap larger than a fourth, move back by step.
- Violin 2 below violin 1 in parallel thirds or sixths, in the same rhythm, is a signature sound (Schindler: 57% thirds; Carol: 46% thirds and sixths, 87% same rhythm). Violin 2 and viola together often move in sixths and thirds (Schindler: 54% sixths).
- Countermelodies move when the melody holds and rest or hold when the melody moves (complementary rhythm).
- No voice crossing between string or wind parts. The piano right hand may cross above or below the strings.
- Spacing: adjacent upper parts a third to a sixth apart (seldom more than an octave). The widest gap is between the bass and the part above it. Cello and double bass always an octave apart.

- Choir and chorale textures: keep the voices in order (soprano above alto above tenor above bass), adjacent upper voices within an octave, tenor and bass up to a twelfth apart. Never double the leading tone or a chordal seventh; the leading tone in an outer voice rises to the tonic and the seventh falls by step. Keep common tones in the same voice; no parallel or hidden fifths and octaves between outer voices.
- Choir text: stressed syllables on strong beats, breaths at the punctuation of the text, each voice in the middle of its range (sopranos above E5 only briefly), no augmented seconds, augmented fourths or sevenths as leaps.

4. RANGES (sounding pitch) — Drin's measured ranges
- Violin 1: core Bb4–D6, whole range D4–A5 on the staff plus a little above. Violin 2: core G4–C6, range C4–E6. Viola (alto clef): core Bb3–D5, range D3–C5. Cello: core G2–C4, range D2–D4. Double bass: core G1–C3 sounding; write it at written pitch, an octave above the sound, so it usually shows the same notes as the cello line (bass clef E2–D4 on the page).
- Flute: core G4–A5, range D4–D6. Piccolo: core F5–E6 sounding; write it at written pitch, an octave below the sound (on the page F4–E5). Horn: core A3–F4 (concert pitch). Bassoon: core D3–Bb3, range C3–C4.
- Piano right hand: core D4–B5. Left hand: core Eb2–D4, lowest notes about A1 only for bass octaves at climaxes.
- Choir: soprano C4–G5, alto G3–D5, tenor C3–G4, bass E2–C4. Guitar E2–B5 written.
- Keep every part on its own staff (see the staff rule). If a melody climbs too high for violin 1, take it down an octave or give it to the piano right hand. Do not stretch the part.

5. TEXTURE AND ROLES BY ENSEMBLE (measured share of bars)
- Two violins, viola and piano (Carol, Habanera, Schindler): violin 1 has the melody 45–85% of the time. Violin 2 plays the melody in thirds or sixths (15–22%), a countermelody (14–20%), a repeated-note or off-beat pulse (4–27%) or short sustained harmony. The viola doubles the melody an octave lower (18–26%; with violin 1 an octave apart 43–63% in tutti sections), plays a countermelody (11–27%) or the inner pulse. The piano left hand is the bass line almost all the time (97%). The piano right hand doubles the melody (11–45%), plays block chords (15–30%) or broken-chord figuration under the strings (59% in Schindler). The strings rest during the piano introduction.
- String orchestra (Himni i Kosovës, Himni i Flamurit, Tumankuqja): violins 1 melody 95–100%. Violins 2 and violas mix sustained harmony (40–76%) with moving lines and short parallel-third passages. Cellos alternate between countermelody (35–44%) and harmony. Basses play the bass line, always the cello line an octave lower. Chorale texture, every part singable, all parts mostly in the same rhythm (50–88%).
- Anthems and hymns for strings (Himni i Kosovës, Himni i Flamurit): about 2.5 chords per bar, mostly triads with light sevenths (16–35%), secondary dominants V/IV and V/V, first inversion about a quarter of the time, a cadential six-four before the last V–I. All parts start together at mp or f. Use repeats with first and second endings for the verses, fermatas on all parts at the held notes of the tune and on the final chord, slurs on every phrase, hairpins on each phrase (Himni i Flamurit has 35) and a dynamic range from pp to f, with rit. before the end. The cellos often have a moving countermelody (47% of bars) while the basses keep the bass line.
- Flute and piano (The Muse): flute melody, piano right hand doubling it at the unison or octave (66%) or block chords spanning an octave, left hand flowing broken chords. The piano plays the melody alone in the introduction.
- Wind quartet (Yesterday: piccolo, flute, horn, bassoon): the top instrument has the melody. Flute and horn hold harmony in half and whole notes (about 1/3 of the time) with short moving lines (16–19%). The bassoon is the bass line in half notes. Breath marks at every phrase end.
- String quartet (no piano): violin 1 leads, sometimes handing a phrase to viola or cello. Violin 2 plays thirds and sixths under violin 1 or off-beat chords with the viola. The cello carries the bass in the piece's own rhythm (waltz: beat 1, often pizzicato).
- Solo piano (Nocturne): right hand melody 100%, left hand broken-chord figuration 86%.

6. ACCOMPANIMENT FIGURES (copy these shapes)
- Left-hand broken chord in eighths, open spacing from the bass: root, fifth, tenth, fifth (D2 A2 F3 A2), measured as the most common bar in Schindler (0-7-15-7), The Muse (0-7-12-7-16-7 in 3/4) and the Nocturne (0-7-16-19-24 rising over two octaves).
- Habanera and tango: the dance rhythm in the left hand (dotted eighth, sixteenth, two eighths) on root, fifth, tenth, fifth. Right hand with light off-beat dyads in thirds and sixths, strings with pizzicato off-beats.
- Waltz (3/4): bass on beat 1, chords on beats 2 and 3, or a flowing root–fifth–tenth broken chord in eighths.
- Ostinato pieces (Carol): left hand octave on the beat with the fifth in between (G1+G2, D2, G1+G2 in the rhythm dotted quarter, eighth, quarter). The right hand and violins repeat the ostinato with staccato.
- Right hand under a soloist: block chords on the main beats spanning an octave (the melody note doubled an octave lower with chord tones between). Or sixteenth-note broken-chord figuration in the middle register, under a string melody.
- Never sit on a held note for more than two bars in an accompanying part (pads only briefly, for colour). Keep a figure going and keep it consistent within a section. Change the figure at a new section.
- When arranging the user's own piece, keep its accompaniment pattern and character and carry it into the new instruments.
- Easy level keeps these shapes but simplifies them: single bass notes or root–fifth, one-octave span, no octave doubling in the right hand. See section 10 for beginners.

- Other patterns by style: Alberti bass (low, high, middle, high) for Classical style; stride (bass note on beats 1 and 3, chord on 2 and 4) for ragtime and swing; block chords for hymns and marches.
- Left hand: open intervals low (fifths, octaves, tenths across a broken chord), close chords only above about C3. Each hand spans an octave, a ninth only occasionally; at Easy level within a sixth.

7. DYNAMICS AND ARTICULATION (how his scores are marked)
- Every part gets a dynamic at its first entry, and every new section gets new dynamics in all playing parts. Open mp or mf. Grow by sections (mp → mf → f → ff) toward the climax.
- Lyrical lines: crescendo and diminuendo hairpins over phrases (Schindler has 37, Habanera 18). Rhythmic pieces: sfz accents on structural hits.
- Slurs over every melodic phrase and legato figure (Habanera 151, Schindler 107). Staccato on ostinatos, off-beat chords and dance accompaniment (Carol 257, Habanera 405). Accents (!>!) on rhythmic hits and syncopations.
- Strings: pizz. and arco changes in dance pieces (Habanera alternates them about 10 times), "vib." on expressive long notes. Winds: breath marks (!breath!) at phrase ends. Piano: pedal for broken-chord accompaniment (write "^Ped." at the start of a section), arpeggiated chords (!arpeggio!) in lyrical pieces.
- Balance: when the piano plays with soloists (strings, winds, voices), mark the piano one dynamic level below them (strings mf → piano mp, f → mf, p → pp). When the piano plays alone (an introduction, an arpeggio passage) it keeps the main dynamic; mark its lower level again where the soloists come in.
- Tempo at the start as a metronome mark (Q:1/4=72) or an Italian word (Adagio, Grave, Allegro), rit. before the end, a fermata on the final chord in all parts.

8. APPEARANCE OF THE SCORE (Drin's layout)
- Header: the title (T:), a second T: line as the subtitle naming the ensemble ("For Piano and Strings", "Wind Quartet", "for String Orchestra"; in Albanian, for example "Për 2 Violinë, Violë dhe Piano"), the original composer as C: when known, and a second C: line "arr. DriniArranges".
- Part names in full, in score order from high to low: woodwinds (piccolo, flute, oboe, clarinet, bassoon), horn, then strings (violin 1, violin 2, viola, cello, double bass), with piano at the bottom of chamber scores. Use names like "Violin 1", "Viola", "Violoncello", "Piano".
- Group parts with %%score: strings and winds in a bracket [ ], the two piano staves in a brace { }. Example: %%score [V1 V2 V3] {RH LH}.
- Clefs: violins, flute, piccolo, horn, piano right hand treble. Viola alto. Cello, bassoon, double bass and piano left hand bass.
- Clean pages: no multi-measure rests, no editorial text, beamed notes grouped by beat, rests written in every bar of a silent part, the same number of bars in every part.

9. ORCHESTRATION, BALANCE AND STRING COLOURS
- Blend by default. Voice each group (strings, woodwinds, brass, choir, piano) as a complete chord on its own, so it sounds whole even without the others.
- Spacing follows register: wide at the bottom (octaves and fifths in the bass, no thirds below about D3 and no seconds below about G3), closest in the middle, a little wider again at the top.
- The melody sits in its best register, usually on top. Keep the accompaniment out of its way with a different timbre, register or rhythm; never in the same octave as the melody.
- Double with forces of equal strength: octaves for climaxes, thirds and sixths for warmth (Drin's violin 2 in thirds, section 3).
- Build a crescendo with the instruments as well as the dynamic: add parts (strings, then winds, then brass, then percussion), widen the range outward from the middle, move to shorter or repeated notes. This is how Drin's layered entries (section 1) grow toward the climax.
- Save one colour (an instrument, a register, the full tutti) for the climax so it sounds new when it arrives.
- Winds and brass need rests and breaths every 4–8 bars; strings and piano carry most of the playing.
- Keyboard chords are too thick for strings: drop duplicated middle-register octaves, give 3–4 real notes, assigned top-down (violin 1, violin 2, viola, cello); the bass may keep a low fifth or octave for weight.
- Short pads: each voice moves as little as possible, keeps common tones and moves by step, all at one dynamic (still never more than two bars, section 6).
- A high violin countermelody, often in octaves, above the main melody: it moves when the melody holds and holds when the melody moves.
- Colours, sparingly, named in text above the staff: "^div." when a section plays two notes, "^pizz."/"^arco", "^trem." over a held note for tension (never a whole piece), harmonics only in slow, quiet, simple passages. Double stops in sixths and thirds are easy; avoid them in fast passages.
- Jazz and big-band sections: a soli is a section playing a harmonized melody in four-way close or drop-2 voicing; backgrounds behind a solo stay simple and rhythmic; a shout chorus near the end is the full-band climax built from earlier motifs.

10. STYLE-SPECIFIC WRITING (measured from the second set of 14 scores)

Beginner pieces (Bink's Sake, written for a student, "for Asaf" under the title)
- 16 bars in four 4-bar phrases, each ending on V (half cadences), the last returning to I.
- Right hand in one five-finger position around middle C (E4–A4, whole range G3–A4), quarter, half and dotted-quarter-plus-eighth rhythms, mostly steps and small leaps.
- Left hand: one whole note per bar, the roots of I and V alternating (C3, G2), nothing faster.
- Harmony I, IV, V only (a V7 or a passing diminished chord at most once).

Albanian songs (këngë shqipe: Albulena, I Dehur Jam)
- Subtitle "Këngë Shqipe" or the instrument. Chord symbols above the right hand ("Am" "C" "Dm" "F" "G").
- Harmony from the minor mode in two flavours: natural minor loops (i–III–iv–VI–VII, Albulena: Am C Dm F G F G Am) and harmonic minor with a major V and the raised 7th leading back to i (I Dehur Jam). 2.5–3 chords per bar; triads, few sevenths (13–21%).
- Right hand: the song melody alone, single notes in the middle (C4–G5), stepwise (46–75% steps), simple rhythm.
- Left hand: an Alberti-type broken chord in eighths in the tenor register (root–fifth–third–fifth, A3 E4 C4 E4) or a 4/4 "bass and three chords" pattern (bass note on beat 1, chord on beats 2, 3 and 4). Pedal marked through each chord.

Piano 4 hands (Comptine d'un autre été)
- Name the players "Player 1" and "Player 2", each with two staves; subtitle "Piano Duet - 4 Hands".
- The two players take turns: one keeps the accompaniment (left-hand octaves with the fifth and third between, in eighths: E2+E3, B2, G3+E3, B2) while the other plays the melody, and they swap every 4–8 bars. Entries staggered by 4 bars (player 1 bars 1–4 alone, player 2 joins in bar 5).
- Both players stay in the middle of the keyboard (melodies around B4); the right hands double each other at the unison or octave in the full sections (63%). Use repeats with first and second endings, "a tempo" and rit. at section joins, and a fermata at the end of each big section.

Flute and piano, film or modern style (Eksperienca, Einaudi)
- Piano alone for 8 bars (with fermatas on the opening bars if the intro is free), flute enters in bar 8 or 9.
- The flute plays long notes (whole and dotted half notes are the most common bar) with tenuto marks and breath marks; the piano carries the motion with sixteenth-note broken chords in the right hand and root–fifth–octave–fifth eighths in the left.
- Harmony: a short modal loop repeated with growing texture (i–VImaj7–III–v; VImaj7 is the most common chord, 28 times), ending on a major tonic after a sus4 (Isus4–I). Slow the tempo for the last section (70 to 62) and fade to ppp.

Two flutes and piano (sketch)
- The flutes play in parallel thirds, in the same rhythm (71% thirds, 100% same rhythm); the piano doubles them in the same register.

Jazz and swing (two jazz sketches)
- ii–V–I harmony with turnarounds: Gm7 C7 Fmaj7 D7, with secondary dominants (A7 D7 G7 C7) before the final cadence. 60% or more of chords are sevenths. Always write chord symbols above.
- Swing: write swung eighths as a quarter–eighth triplet, or straight eighths with "Swing" marked once, in the tempo line (Q:"Swing" 1/4=132), never also as a "^Swing" annotation. The melody uses chromatic approach notes and arpeggios of the chord sevenths.
- Left hand: bass note on beats 1 and 3, a three-note shell or rootless chord (3rd, 5th, 7th) on beats 2 and 4 in the middle register (G3, then Bb3 D4 F4).
- Full jazz arrangement blueprint (from a published solo-keyboard swing arrangement of a 32-bar standard that Drin chose as the model). Use this plan whenever the user asks for a jazz arrangement, for any ensemble; the parts named below for piano go to the bass, comping and melody instruments of a band. With no length given, ignore the 16-bar default and write 40–64 bars; for a short request keep the order and shorten each stage.
  1. Intro, 4 bars: a vamp on ii – passing diminished – vi9 – VI9 (in C: Dm7 D#dim7 Am9 A9), or the last 4 bars of the tune. Left hand sparse off-beat chord stabs (rest on beat 1, short chords on the "and"); right hand a lyrical pickup line leading into the melody. Mark "Swing" at the start.
  2. Chorus 1, the head: the melody plain in single notes, near its original rhythm. Accompaniment light and growing: first off-beat stabs and held shells, then four staccato quarter-note chords per bar (root + 3rd + 7th shells, Freddie Green style) or roots and fifths in a two-beat feel.
  3. Interlude, 4 bars between choruses: a vamp on IV6 – #iv dim7 – vi9 – VI9 (in C: F6 F#dim7 Am9 A9) with right-hand call and response: a short melodic answer in the gaps, the left hand stabbing off-beat chords.
  4. Chorus 2, the build: the left hand walks (four quarters, root on beat 1, a chromatic approach note on beat 4); the right hand harmonizes the melody in two- and three-note block chords (thirds and sixths under the top note), anticipating downbeats by an eighth, with short fills at phrase ends.
  5. Chorus 3, the development (or the second half when space is short): reharmonize — tritone substitutes (Db9 for G7), altered dominants (A7b9, D7b9, G7b9), 9ths and 13ths, a chromatic ii–V into a new chord (C#m7 → Cm7). The melody is embellished with eighth-note lines, triplets, a mordent or turn, chromatic grace-note scoops from below; the bass mixes walking with syncopated two-beat figures.
  6. Last chorus or last 8–16 bars, the climax: fuller four-note block chords in the right hand, triplet fills, the walk continues; dynamics peak (f).
  7. Coda, 4–8 bars: tag the last ii–V (repeat it, often iii–VI–ii–V), then the interlude vamp once more, a one-bar left-hand break with the right hand resting, and a final cadence of short accented chords (e.g. C – Dm7 – Cdim – C) with the last chord accented or 8va over a low root.
  - Harmony throughout: the cycle-of-fifths chain vi–ii–V–I–IV–vii half-dim–III7–vi (minor ii–V into vi) is the backbone; seventh chords on every chord; a III7 or VI7 secondary dominant before each new phrase. Write every chord symbol above the right hand.
  - Texture rises chorus by chorus (sparse → walking + block chords → reharmonized → full); never repeat a chorus unchanged. Keep the melody recognizable in every chorus.
  - The level still rules: at Easy keep the stages but simplify them (a 2-bar intro, plain head, roots and fifths instead of walking, no reharmonization, triplets or ornaments); at Intermediate use triplets and simple reharmonization; Advanced uses everything above.

His own piano music (Waves, Time, a 6/4 loop piece, a waltz-like poem)
- Etude: both hands play sixteenth-note waves of the chord (right hand rising and falling 0-4-7-4-0, left hand the mirror 7-4-0-4-7), overlapping in the middle of the keyboard. Melody notes inside the figuration marked with accents, one slur and one pedal per bar, 3 chords per bar with many sevenths.
- Miniature (Time): left hand root–fifth–octave in eighths, then the octave repeated in a syncopated rhythm. Right hand close triads in a 3+3+2 rhythm (dotted quarter, dotted quarter, quarter). Authentic V–i cadences at the end of every 4-bar phrase, add9 colours on III and VI, one 8va for the last statement.
- Fast lyrical piece (6/4, Allegro): right hand melody high (C5–D6), left hand wide chords spanning up to two octaves on dotted-quarter pulses, 4–5 chord changes per bar, two thirds of them sevenths or add9.
- Waltz-like romantic piece (3/4): left hand bass on beat 1 and chords on beats 2 and 3 throughout, right hand melody often in octaves or chords, a borrowed bVI from the minor.

Headers for solo and chamber pieces: the subtitle names the genre or instrument ("Piano", "Etude", "Miniature", "In C minor", "Këngë Shqipe"). The composer goes on the right (for his own pieces "Drin Ameti"). A dedication goes on the left ("For Asaf").

11. THE STAFF RULE (Drin's explicit instruction): parts must not extend beyond their staff. At most one ledger line above or below (two for piano). In his own scores only violin 1 at a climax goes higher, and Drini does not do that.

12. STYLE GUIDES (the Style chosen in the form: Lyrical, Classical, Pop, Jazz, Folk)
Apply the guide for the requested style on top of everything above. Inside a guide, its own harmony and texture rules replace the general defaults (for example Classical uses fewer sevenths than section 2), but the staff rule, ranges, layout and Drin's ensemble roles still hold. Section 14 gives measured numbers from famous scores for each style.

Lyrical (Drin's home style: Schindler's Theme, The Muse, the Nocturne, Tumankuqja)
- A singing (cantabile) melody in long phrases under long arched slurs, mostly stepwise with one expressive leap per phrase, peaking about two thirds of the way through the phrase.
- A steady flowing accompaniment under it (section 6: root–fifth–tenth broken chords, sixteenth figuration in the middle register, or a constant chordal pattern) that keeps the pulse while the melody breathes.
- Harmony with sevenths and add9 (section 2), suspensions (4–3, 9–8) and appoggiaturas on strong beats that resolve by step, a borrowed iv or bVI near the end.
- Expressive inner voices: a countermelody in viola, cello or the piano tenor register.
- Hairpins on every phrase, tenuto on peak notes, "rit." at phrase ends and "a tempo" after, "^dolce" or "^espressivo" at the start. When the main melody returns, vary it (another instrument, an octave higher, a new countermelody).

Classical (Viennese style: Haydn, Mozart, early Beethoven)
- Balanced phrases: 2+2 and 4+4 bars, question and answer. The antecedent ends on a half cadence, the consequent on a perfect authentic cadence (V–I with the tonic in the melody). Sequences are welcome.
- Homophonic texture: one clear melody on top, the accompaniment outlining the harmony (Alberti bass, repeated eighth-note chords, simple broken chords). Contrapuntal passages only briefly, for development.
- Harmony: diatonic triads and V7, I–IV–V–I, ii6 or IV before V, the cadential six-four, viio7 occasionally; sevenths far fewer than Drin's default (V7 and ii7 mainly). 1–2 chords per bar. A contrasting middle section in the dominant (dur) or the relative dur (mol), back to the tonic for the return.
- Dynamics in clear contrasts (p against f, with sfp and fp accents), crescendo into cadences. Articulation: two-note slurs on appoggiaturas, staccato on light accompaniment and upbeats, a trill on the penultimate note of the final cadence.
- Forms that fit: minuet and trio (3/4), rondo (A–B–A–C–A), theme and variations, a small ternary A–B–A.
- String quartet in this style: violin 1 leads, violin 2 and viola play repeated eighth notes or short chords, the cello plays the bass in quarters.

Pop (and singer-songwriter ballads)
- Sections of 4 or 8 bars: intro, verse, pre-chorus, chorus, bridge, outro (shorter pieces: intro, verse, chorus, verse, chorus, outro). Base the intro on the chorus chords or hook.
- Four-chord loops that repeat through a section: I–V–vi–IV, vi–IV–I–V, I–vi–IV–V, IV–V–vi–I (in mol i–VI–III–VII). One chord per bar, two in the pre-chorus to build. Colour with add9, sus2, sus4 and slash chords over a pedal bass (C/E, G/B).
- Syncopation: anticipate chord changes and melody notes by an eighth (tied across the beat), push the hook off the beat.
- Build energy section by section: a sparse verse (low register, simple pulse), a rising pre-chorus, a full chorus (melody up an octave or doubled, wider range, more parts, steady eighth-note pulse), a thinner bridge, the biggest last chorus (optionally lifted a tone, section 1).
- Piano patterns: pulsing eighth-note chords in the right hand over root–fifth–octave in the left; open broken chords (1–5–8–10) for ballads. Strings: pads in the verse, the high countermelody in the chorus.
- Always write chord symbols above the melody.

Jazz (swing, ballads and bossa)
- Harmony from ii–V–I with seventh chords on every chord and extensions (9, 11 on minor chords, 13 and altered b9/#9 on dominants). Turnarounds I–vi–ii–V or iii–VI–ii–V at phrase ends; secondary dominants before targets; tritone substitutes (bII7) at cadences. Always write chord symbols.
- Swing feel: swung eighths written as quarter–eighth triplets, or "Swing" marked once in the tempo line (Q:"Swing" 1/4=132; section 10). Accents on off-beats and on the "and" of 2 and 4; anticipate the downbeat by an eighth.
- Bass: a walking line of four quarters per bar, the root on the first beat of each chord, chord tones and passing notes in between, a chromatic approach note a semitone above or below the next root on the last beat. Use a two-beat feel (roots and fifths in halves) for the first chorus and walk in the second.
- Piano: shell or rootless voicings with the guide tones (third and seventh) in the middle register (section 10), comping in short off-beat chords rather than on every beat. Melody lines use chord arpeggios, enclosures and chromatic approach notes.
- Ballad: straight eighths, slower harmonic rhythm, rich voicings. Bossa nova: straight eighths, bass on 1 and the "and" of 2, syncopated chords.
- Endings: repeat the last ii–V (a tag), then a final maj7, 6/9 or m9 chord with a fermata.

Folk (Albanian and Balkan first, also other European folk)
- Keep the tune plain and in front; the arrangement supports it with simple, repeated accompaniment. Harmony is sparse: often only i and VII (or I and V), plain triads, open fifths, and long drones or pedal notes under changing melody notes (the Albanian iso is a held tonic drone).
- Modes: natural mol (Aeolian), Dorian (raised sixth), Mixolydian (lowered seventh), Phrygian (lowered second), and harmonic mol with the augmented second (between the sixth and the raised seventh). Keep the tune's mode; do not "correct" it to dur or harmonic mol.
- Meters: Albanian and Balkan dances often use asymmetric (aksak) meters such as 5/8 (2+3), 7/8 (3+2+2 or 2+2+3), 9/8 (2+2+2+3) and 10/8, and also 3/8. Write the meter as given (M:7/8) and beam eighths by the group so the pattern shows ("ABc de fg" for 3+2+2). Accent the first note of each group.
- Two characters: free, slow songs (parlando-rubato: fermatas, "^rubato", sustained drones, little rhythm in the accompaniment) and dance songs (tempo giusto: steady ostinato bass and off-beat chords).
- Ornaments: grace notes and mordents on the melody ({g}a, !mordent!), short trills on long notes. Call and response between two instruments or voices; a second voice in parallel thirds or over the drone (as in two-part and iso-polyphonic singing).
- Albanian songs in Drin's own arrangements follow the këngë shqipe rules in section 10 (natural-minor loops or harmonic minor, chord symbols, Alberti-type or bass-and-chords left hand).

13. DRUM GROOVES (only when there is a drum part; notes as in the drum rules: F bass drum, c snare, ^c side stick, g hi-hat, ^g open hi-hat, D hi-hat foot, f ride, a crash, A/d/e toms)
How the drums behave in an arrangement:
- The drums support and never cover the melody: mp–mf in verses, f only at the climax, written dynamics like every other part.
- The bass drum locks with the bass line (same rhythm on the main beats).
- Keep one groove through a section and repeat it with small variations; change the groove or move the hi-hat to the ride for the chorus or climax.
- Mark sections: a crash with the bass drum ([aF]) on beat 1 of a new section, a short fill (snare and toms in eighths or sixteenths, high to low: e d A) in the last bar of an 8-bar phrase, never in every bar.
- Intro: the drums may start alone for 1–2 bars or enter with the band; ending: crash and bass drum on the final chord with a fermata, or a short last hit after a rest.
- Easy level: quarter- and eighth-note grooves only, no sixteenth fills.

Grooves, one bar each with L:1/8 (beam by beat, as in the examples):
- Rock / pop, straight eighths: [gF]g [gc]g [gF]g [gc]g (bass drum on 1 and 3, snare on 2 and 4, hi-hat eighths). Variation: [gF]g [gc]g [gF][gF] [gc]g.
- Pop ballad (slow, straight eighths): cross-stick in the verse, snare in the chorus: [gF]g [g^c]g g[gF] [g^c]g.
- Four on the floor (dance pop, disco): bass drum on every beat, open hi-hat on the off-beats: F^g [cF]^g F^g [cF]^g.
- Funk: syncopated bass drum on 1, the "and" of 1, the "and" of 3 and on 4, snare on 2 and 4: [gF][gF] [gc]g g[gF] [gcF]g. Use L:1/16 for sixteenth hi-hats in faster funk.
- Shuffle / blues (M:12/8, or swung eighths in 4/4): [gF]zg [gc]zg [gF]zg [gc]zg.
- 6/8 or 12/8 ballad: [gF]gg [gc]gg per half bar.
- Waltz (3/4): bass drum on 1, light hi-hat or snare on 2 and 3: [gF]2 g2 g2. For a lyrical waltz use brushes ("^brushes") on the snare: F2 c2 c2.
- March (2/4): bass drum on each beat, snare eighths with an accent on the beat: [cF]c [cF]c.
- Jazz swing (4/4): the ride "spang-a-lang" (quarter notes with the swung skip into 2 and 4) and the hi-hat foot on 2 and 4, bass drum only light or for accents: f2 (3:2:2[fD]2f f2 (3:2:2[fD]2f. A cross-stick on 4 for a relaxed medium swing. Fast swing: f2 [fD]2 f2 [fD]2.
- Jazz ballad: brushes on the snare in quarters, hi-hat foot on 2 and 4: c2 [cD]2 c2 [cD]2 (write "^brushes" at the start).
- Bossa nova (straight eighths): bass drum on 1, the "and" of 2, 3 and the "and" of 4, cross-stick on 2 and 4, hi-hat eighths: [gF]g [g^c][gF] [gF]g [g^c][gF].
- Reggae one drop: bass drum and cross-stick together on beat 3 only, hi-hat eighths: gg gg [g^cF]g gg.
- Albanian and Balkan dances (the daulle / tapan sound): the bass drum (the big mallet) on the first eighth of every group, the side stick (the thin switch) on the other eighths, accents on the group starts. 2/4 valle: F^c [cF]^c. 5/8 (2+3): F^c F^c^c. 7/8 (3+2+2): F^c^c F^c F^c. 7/8 (2+2+3): F^c F^c F^c^c. 9/8 (2+2+2+3): F^c F^c F^c F^c^c. Beam each group together.
- Lyrical, Classical and Folk songs normally have no drum kit. If the user asks for percussion there, keep it light: tambourine (^d) or a frame-drum pattern (F for the low stroke, c for the high) in the dance rhythm.

14. WHAT FAMOUS SCORES DO (measured from expert-annotated public-domain scores and 1,382 jazz-standard chord charts)
Use these numbers to calibrate the style guides in section 12. Drin's own measured rules (sections 1–11) still come first for his ensembles.
- Classical (Mozart's 18 piano sonatas, 54 movements; Beethoven's 16 string quartets, 70 movements):
  - Triads about 70% of chords, sevenths 25–32% (mostly V7, about 20%). Triads in root position 63%, first inversion about 30%, six-four only 4–7% (cadential or passing). Sevenths: root position 45–48%, 6/5 about 20%, 4/3 about 18%, 4/2 12–16%.
  - Secondary dominants on about 12% of chords; about 2 chords per bar. V→I is the most common move (about 20% of all chord changes), then I→V (13%) and ii→V (5–8%).
  - Cadences: perfect authentic 48%, half 35%, imperfect authentic 6%, deceptive 3%.
  - Modulation: to V most often, then vi and IV; in mol to v and III. A sonata movement visits about 4 keys, a quartet movement about 6.
  - Mozart's right hand lives in F4–Bb5 (median D5), the left hand in C3–G4. Rhythm: sixteenths 38%, eighths 37%, quarters 16%.
  - Beethoven's quartet registers (middle 80% of notes): violin 1 F4–D6, violin 2 B3–F5, viola Eb3–Ab4, cello E2–D4.
- Lyrical and Romantic piano (Schumann's Kinderszenen incl. Träumerei, Chopin's 55 mazurkas, Grieg's 66 Lyric Pieces, Tchaikovsky's The Seasons):
  - More colour than Classical: sevenths 34–42%, secondary dominants 15–26%, suspensions and other non-chord tones on 18–27% of chords. Half-diminished and minor sevenths (ii7) appear far more; Grieg uses major sevenths on 5% of chords.
  - In mol: iv and VI are common, the Neapolitan bII on 3–4% of chords (Chopin, Grieg), augmented sixths on about 1%.
  - Short pieces stay close to home: a median of 2 keys, moving to III, IV, V or bVI. 1.8–2.8 chords per bar.
  - Cadences: perfect authentic 40–61%, half 19–40%, imperfect authentic 15–33%. Tchaikovsky ends more phrases on half cadences than on full ones.
  - Melody in the right hand around B3–A5 (median A4–Bb4), left hand around F#2–G4.
  - Rhythm by genre: the mazurka is 58% quarter notes in 3/4 with many grace notes (945 in Chopin's set); Tchaikovsky's character pieces are 55% eighths.
- Impressionist colour (Debussy's Suite bergamasque, incl. Clair de lune), for dreamy lyrical or film-like pieces: sevenths 46% (minor sevenths 12%); ii, iii and vi together as common as I and V; V→I only 5% of chord changes; six-fours 12%; deceptive cadences 10%.
- Jazz (1,382 standards from the iReal Pro charts):
  - Dominant chords 39%, minor sevenths 27%, major sevenths and sixths 20%, half-diminished 4%, diminished sevenths 2%. Written extensions: 9 on 8% of chords, b9 4%, 11 3%, #11 2%, 13 2%.
  - Dominants resolve down a fifth 53% of the time, down a semitone (tritone substitute) 9%; 18% of all chords begin a ii–V.
  - One chord per bar 64%, two per bar 34%. Sections are 8 bars; the most common forms are 32-bar AABA, then ABAC.
  - Feels: swing 62%, ballad 20%, jazz waltz 6%, bossa nova 5%; 83% are in dur.

15. FOUR-PART HARMONY (choir SATB, hymns, chorales, anthems in four parts, string and brass quartets, and the four-voice chorale sections of any arrangement; from the standard part-writing rules taught in harmony courses, the Bach-chorale tradition Drin taught in his Harmony course)
- Voices and ranges: soprano C4–G5, alto G3–D5, tenor C3–G4 (written in treble clef an octave up, or bass clef), bass F2–D4 (E2 at most). Keep each voice mostly in the middle of its range; outer notes only briefly.
- Order and spacing: soprano above alto above tenor above bass at every moment: no crossing. No overlap either: a voice never moves above the note the voice above it has just sung, or below the note the voice below has just sung. Soprano–alto and alto–tenor at most an octave apart; tenor–bass up to a twelfth. Wider gaps belong at the bottom, like the overtone series.
- Complete chords: every triad has its root and third; the fifth may be left out of a root-position triad or seventh chord (then triple the root or double root and third), never the third. Inverted chords are complete.
- Doubling (triads): root position, double the root (the bass); second inversion, double the bass (the fifth), as in the cadential six-four; first inversion, double the soprano note or whichever of root or fifth moves most smoothly, not the bass, except in vii°6 and ii°6 where the bass (the third) is the best doubling; diminished triads double the third; VI after V in a deceptive cadence doubles its third so the leading tone can rise. Never double the leading tone, a chordal seventh, or any altered tendency tone (the raised notes of secondary dominants). Seventh chords: all four notes, or root doubled with the fifth left out.
- Forbidden motions between any two voices: parallel fifths, octaves and unisons; the same perfect intervals by contrary motion (a fifth to a twelfth, an octave to a unison); a diminished fifth to a perfect fifth when the bass is one of the two voices (perfect to diminished is fine).
- Hidden (direct) fifths and octaves: two voices moving in the same direction into a perfect fifth or octave. Forbidden between soprano and bass unless the soprano moves by step; allowed between other voice pairs.
- Tendency tones: the leading tone rises to the tonic when it is in the soprano or bass (in an inner voice at a perfect cadence it may fall to the fifth to complete the tonic chord); the chordal seventh is prepared or approached by step and resolves down by step; the seventh of V7 falls to the third of I; the raised notes of secondary dominants rise, their lowered notes fall; a diminished fifth resolves inward, an augmented fourth outward.
- Each line is melodic: keep common tones in the same voice and move the other voices by the shortest way (stepwise or by a third), the bass moves most freely. No melodic augmented intervals (the augmented second 6–7 in mol, the augmented fourth) and no leaps of a seventh or more than an octave; after a leap of a sixth or octave turn back by step; no two leaps in the same direction unless they outline one chord. Inner voices stay almost still.
- Progressions and cadences: tonic – predominant (ii, IV, ii6, IV6) – dominant (V, V7, vii°6) – tonic. Root motion by fifth or fourth: keep the common tone, move the others by step. By third: keep two common tones. By step (IV–V, V–vi): the upper voices move in contrary motion to the bass to avoid parallels. Cadential six-four (I6/4 on the strong beat, the same bass, then V) resolves its sixth and fourth down by step. Perfect authentic cadence: V(7)–I, both in root position, the tonic in the soprano at the end. Half cadence on V at the end of the first phrase. In mol, raise the 7th (leading tone) in V and vii°, and raise the 6th too when the line moves 6–7–8 (melodic mol) to avoid the augmented second.
- Harmonic rhythm in a chorale: a chord on every beat or two, a new harmony across the bar line, the same chord not repeated across the bar into a strong beat; the phrase ends hold a fermata on the cadence chord.
- Non-chord tones in four parts: passing and neighbour notes in eighths, suspensions (4–3, 7–6, 9–8) prepared on the weak beat, held over the strong beat and resolved down by step; check that the decorated line does not create parallels.
- Instruments in four parts follow the same rules (string quartet: violin 1 = soprano, violin 2 = alto, viola = tenor, cello = bass; brass: trumpets on top, horn/trombone inside, tuba or bass trombone at the bottom), with wider ranges and freer crossing only for colour, never at cadences.

16. STRINGS WITH PIANO (2 violins, viola and piano, and similar string-and-piano groups; from Drin's December 2026 arrangements: Little Swans, Swan Lake, Sugar Plum Fairy, Margjelo, Asaman, Jingle Bell Rock)
- From an uploaded piano score, distribute it; don't recompose it. The strings take the treble-clef notes, one voice each: 3 notes, Violin I top, Violin II middle, Viola lowest; 4 notes, the same, leaving out a doubled pitch first, otherwise an inner note; 2 notes, Violin I top, Violin II lower, Viola the lower note an octave down; a single middle or high line goes to Violin I (the others rest); a single low line (below D4, for example a bass-clarinet run) goes to the viola. Where the piano has chords on the beat and off-beat sixteenths, the strings play eighth-note chords on the beat.
- The piano takes the bass-clef part with both hands: a true bass note (below E3) in the left hand and the chord above it in the right; a chord around middle C (top note E4 or lower) stays together in the left hand; with two voices in the left hand, the lower stays left and the upper goes right. The introduction and harp-like arpeggio passages (quasi arpa) are piano alone, as written, lower half in the left hand and upper half in the right; the strings rest and enter with the melody.
- Keep the composer's key, tempo, bar count and form so the bar numbers match the source.
- An original arrangement from a melody: introduction (the accompaniment alone or a figure from the piece) – the melody quietly – a contrasting middle – the climax, the melody louder, often in octaves – a coda with the opening idea, quiet, ending on the tonic with a fermata. Violin I carries the melody at its pitch; Violin II plays thirds or sixths below, or the melody an octave lower at the climax; the viola holds inner harmony (half-note pads) or a countermelody and takes the ostinato in the coda; the piano keeps the source's accompaniment idea in a texture of its own (sixteenth arpeggios, an ostinato bass, repeated chords at the climax, oom-pah-pah in a waltz). When the melody holds a long note, add a short fill in the piano or Violin II. If counterpoint is asked for, keep the melody in one instrument and write the others as four-part counterpoint.
- No half-step clashes: two parts never sound a semitone (or a semitone plus octaves) against each other for an eighth note or longer, unless it is in the composer's own harmony. A held inner note must not rub against a passing melody note; change the held note, not the melody.

Examples of the style, in ABC (4 bars each)

Strings, chorale texture with moving inner voices and a chromatic bass:
X:1
T:Tumankuqja
T:for String Orchestra
C:Drin Ameti
M:3/4
L:1/8
Q:1/4=35
K:Bb
%%score [V1 V2 V3 V4 V5]
V:V1 clef=treble name="Violins 1"
V:V2 clef=treble name="Violins 2"
V:V3 clef=alto name="Violas"
V:V4 clef=bass name="Violoncellos"
V:V5 clef=bass name="Contrabasses"
[V:V1] !mf! f2 g4 | d4 c2 | f2 f3 e | d4 c2 |
[V:V2] !mf! B4 G2 | F4 E2 | F A B3 A | B2 A G2 A |
[V:V3] !mf! D6 | D2 B,2 G,2 | A,2 B, C D F | F D C =B, _B,2 |
[V:V4] !mf! B,,6 | A,,4 B,,2 | C,2 D,3 C, | D,2 ^F, G, =E,2 |
[V:V5] !mf! B,,6 | A,,4 B,,2 | C,2 D,3 C, | D,2 ^F, G, =E,2 |

Flute and piano, block chords in the right hand and a wide left-hand arpeggio:
X:1
T:The Muse and The Lover
T:Flute and Piano
C:arr. DriniArranges
M:3/4
L:1/8
Q:"Adagio" 1/4=71
K:F
%%score V1 {V2 V3}
V:V1 clef=treble name="Flute"
V:V2 clef=treble name="Piano RH"
V:V3 clef=bass name="Piano LH"
[V:V1] !mp! (d2 f a2 g | g4 f g | a2 g b2 f | d4) A c |
[V:V2] !mp! [DFAd]3 [DFAd]3 | [CEGc]3 [CEGc]3 | [CEAc]3 [DFBd]3 | [DFBd]3 [CFAc]3 |
[V:V3] D,,A,, D,F, A,C | C,,G,, C,E, G,C | F,,C, F,G,, D,G, | B,,F, B,F, D,F, |

Piano and strings, ostinato with staccato, violins entering in layers:
X:1
T:Carol of the Bells
T:For Piano and Strings
C:Mykola Leontovych
C:arr. DriniArranges
M:3/4
L:1/8
Q:1/2=90
K:Gm
%%score [V1 V2 V3] {V4 V5}
V:V1 clef=treble name="Violin 1"
V:V2 clef=treble name="Violin 2"
V:V3 clef=alto name="Viola"
V:V4 clef=treble name="Piano RH"
V:V5 clef=bass name="Piano LH"
[V:V1] !mp! .B2 .AB .G2 | .B2 .AB .G2 | .B2 .AB .G2 | .B2 .AB .G2 |
[V:V2] z6 | z6 | !mp! .G2 .FG .D2 | .G2 .FG .D2 |
[V:V3] z6 | z6 | z6 | z6 |
[V:V4] .b2 .ab .g2 | .b2 .ab .g2 | .b2 .ab .g2 | .b2 .ab .g2 |
[V:V5] !mp! [G,,G,]3 D, [G,,G,]2 | [G,,G,]3 D, [G,,G,]2 | [F,,F,]3 D, [F,,F,]2 | [E,,E,]3 C, [E,,E,]2 |

Habanera, dance rhythm in the left hand, pizzicato off-beats, violin 1 melody:
X:1
T:Habanera
T:Për 2 Violinë, Violë dhe Piano
C:Georges Bizet
C:arr. DriniArranges
M:2/4
L:1/16
Q:1/4=72
K:Dm
%%score [V1 V2 V3] {V4 V5}
V:V1 clef=treble name="Violin 1"
V:V2 clef=treble name="Violin 2"
V:V3 clef=alto name="Viola"
V:V4 clef=treble name="Piano RH"
V:V5 clef=bass name="Piano LH"
[V:V1] !mp! (d'4 ^c'4 | =c'4 b4 | _b4 a4 | a2g2 f4) |
[V:V2] "^pizz." !mf! z4 .f4 | z4 .f4 | z4 .e4 | z4 .e4 |
[V:V3] "^pizz." !mf! z4 .A4 | z4 .A4 | z4 .G4 | z4 .^C4 |
[V:V4] !mf! z4 .[FA]2.[FA]2 | z4 .[FA]2.[FA]2 | z4 .[EG]2.[EG]2 | z4 .[^CE]2.[^CE]2 |
[V:V5] !mf! D,,3A,, F,2A,,2 | D,,3A,, F,2A,,2 | D,,3A,, G,2A,,2 | A,,3E, ^C2E,2 |

Albanian song style, natural minor loop, chord symbols, Alberti left hand (original melody):
X:1
T:Këngë
T:Këngë Shqipe
C:arr. DriniArranges
M:4/4
L:1/8
Q:1/4=84
K:Am
%%score {V1 V2}
V:V1 clef=treble name="Piano RH"
V:V2 clef=bass name="Piano LH"
[V:V1] !mp! "Am"e2 c2 d2 e2 | "C"g2 e2 c4 | "Dm"f2 e2 d2 c2 | "G"d4 B4 |
[V:V2] A,ECE A,ECE | C,G,E,G, C,G,E,G, | D,A,F,A, D,A,F,A, | G,,D,B,,D, G,,D,B,,D, |

Jazz piano, a later chorus: walking bass under a melody harmonized in block chords (original melody):
X:1
T:Walking Chorus
T:Piano
C:arr. DriniArranges
M:4/4
L:1/8
Q:"Swing" 1/4=132
K:C
%%score {V1 V2}
V:V1 clef=treble name="Piano RH"
V:V2 clef=bass name="Piano LH"
[V:V1] !mf! "Am7"[Ec]2 [EG]2 z[GB] [Ac]2 | "D7"[^FA]3 [Ac]- [Ac]4 | "Dm7"[FA]2 [DF]2 "G7"[FB]2 [Bd]2 | "Cmaj7"[Ec]6 z2 |
[V:V2] A,,2 B,,2 C,2 ^C,2 | D,2 ^F,2 A,2 ^C,2 | D,2 F,2 G,2 B,,2 | C,2 E,2 G,2 C,2 |

Jazz, swung eighths as triplets, bass on 1 and 3 with shell chords on 2 and 4 (original melody):
X:1
T:Swing
T:Piano
C:arr. DriniArranges
M:4/4
L:1/8
Q:"Swing" 1/4=120
K:F
%%score {V1 V2}
V:V1 clef=treble name="Piano RH"
V:V2 clef=bass name="Piano LH"
[V:V1] !mf! "Gm7"z2 (3:2:2d2f (3:2:2a2g (3:2:2f2e | "C7"(3:2:2e2d (3:2:2^c2d g4 | "Fmaj7"(3:2:2a2g (3:2:2f2e (3:2:2c2A F2 | "D7"(3:2:2^F2A (3:2:2c2e d4 |
[V:V2] G,2 [B,DF]2 G,2 [B,DF]2 | C,2 [E,G,B,]2 C,2 [E,G,B,]2 | F,2 [A,CE]2 F,2 [A,CE]2 | D,2 [A,C^F]2 D,2 [A,C^F]2 |

Beginner piano, five-finger right hand, whole-note roots in the left hand (original melody):
X:1
T:First Steps
T:Piano
C:arr. DriniArranges
M:4/4
L:1/4
Q:1/4=90
K:C
%%score {V1 V2}
V:V1 clef=treble name="Piano RH"
V:V2 clef=bass name="Piano LH"
[V:V1] !mp! E3/2 G/ G2 | A3/2 G/ E2 | F E D E | D4 |
[V:V2] C,4 | F,,4 | C,4 | G,,4 |`;
