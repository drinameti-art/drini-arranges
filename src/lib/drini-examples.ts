// Excerpts from Drin Ameti's own arrangements and compositions (imported from his MuseScore files).
// The prompt builder picks the one or two closest to each request so Drini can follow his real textures:
// voicing, accompaniment patterns, register and how the parts share the music. Dynamics, slurs and
// articulations were not imported. To add a piece, append an entry (keep each excerpt to about 8–20 bars).

export type OwnExample = { id: string; title: string; ensemble: string; style: string; level: string; about: string; abc: string };

export const OWN_EXAMPLES: OwnExample[] = [
  {
    "id": "nocturne",
    "title": "Nocturne",
    "ensemble": "Solo piano",
    "style": "Lyrical",
    "level": "Intermediate",
    "about": "solo piano nocturne in F# mol/A dur: right-hand melody with inner chord notes, left hand wide broken chords (bass, fifth, tenth) in a flowing 4/4",
    "abc": "X:1\nT:Nocturne\nC:Drin Ameti\nM:4/4\nL:1/16\nQ:1/4=71\nK:A\n%%score V1 V2\nV:V1 clef=treble name=\"Piano RH\"\nV:V2 clef=bass name=\"Piano LH\"\n[V:V1] c4 a6 [cg]2 f2c2 | [Fd]6 [Fd]c B4 c2d2 | [=Fc]6 B2 F2^F2 G2B,2 | A8 A2F2 A2c2 | [FAd]3g a4 z fg2 e2B2 | c3^d e4 z ag=g f=fec | [=FB]3=g ^g3e =f3=c ^c3G | A8 A2F2 A2C2 | [F,D]3G A3=f ^f4 c2d2 | [Ac]3=f ^f3g a3=c' ^c'3a | [=Fg]3=c' ^c'=g^ge =f=c^c=G ^GF^FG | A8 F2G2 A2C2 |]\n[V:V2] F,2C2 F2 A6 z4 | G,,2F,2 B,2[F,D]2 F8 | C,2G,2 B,8 z4 | F,,2C,2 G,2A,2 C4 z4 | D,,2A,,2 F,2A,2 D8 | A,,2E,2 B,2E2 A8 | C,2G,2 B,2C2 C8 | F,,2C,2 G,2A,2 C4 E,,4 | D,,2A,,2 F2A,2 D2D2 F4 | F,,2C,2 A,2C2 F2C2 z2 A2 | C,2G,2 B,4 B,8 | F,,2C,2 G,2A,2 z4 [E,,E,]4 |]"
  },
  {
    "id": "miniature",
    "title": "A Miniature of the Past (Poem op. 23 no. 1)",
    "ensemble": "Solo piano",
    "style": "Lyrical",
    "level": "Intermediate",
    "about": "romantic waltz-like piano poem in 3/4: left hand bass on beat 1 and chords on 2 and 3, the melody entering after a 4-bar introduction, then in octaves and chords",
    "abc": "X:1\nT:A Miniature of the Past (Poem op. 23 no. 1)\nC:Drin Ameti\nM:3/4\nL:1/16\nQ:1/4=120\nK:Gb\n%%score V1 V2\nV:V1 clef=treble name=\"Piano RH\"\nV:V2 clef=bass name=\"Piano LH\"\n[V:V1] z12 | z12 | z12 | z8 z2 B2 | g2f2 g4 f2e2 | d2e2 f4 B2d2 | e2d2 e4 d2c2 | B2c2 d4 A2B2 | c2B2 c4 B2A2 | G2A2 B4 E2F2 | G2F2 G4 F2E2 | =D2E2 F4 B,2B2 | g2f2 g4 f2e2 | f2g2 a4 g2a2 | [gb]4 [egc']4 [gb]4 | [Be]4 [Bf]4 [Bdg]4 |]\n[V:V2] E,4 [G,B,]4 [B,D]4 | D,4 [F,B,]4 [B,D]4 | E,4 [G,B,]4 [B,D]4 | D,4 [F,B,]4 [B,D]4 | E,4 [G,B,]4 [B,D]4 | D,4 [F,B,]4 [B,D]4 | C,4 [E,G,]4 [G,B,]4 | B,,4 [D,G,]4 [E,G,B,]4 | C,4 [E,A,]4 [E,G,]4 | =C,4 [E,A,]4 [G,A,]4 | B,,4 [=D,F,]4 [F,A,]4 | B,,,4 [=D,F,]4 [D,F,A,]4 | E,4 [G,B,]4 [B,D]4 | D,4 [F,B,]4 [B,D]4 | C,4 [E,G,]4 [G,B,]4 | B,,4 [D,G,]4 [E,G,B,]4 |]"
  },
  {
    "id": "trim",
    "title": "Trim mbi trima",
    "ensemble": "Solo piano",
    "style": "Classical",
    "level": "Advanced",
    "about": "Albanian patriotic song for solo piano: hymn-like right-hand chords, left hand octave basses, broken chords and scale runs",
    "abc": "X:1\nT:Trim mbi trima\nC:Drin Ameti\nM:4/4\nL:1/16\nQ:1/4=71\nK:Eb\n%%score V1 V2\nV:V1 clef=treble name=\"Piano RH\"\nV:V2 clef=bass name=\"Piano LH\"\n[V:V1] z2 G2 c2B2 A2G2 F2E2 | C2B,2 C6 E2 G2FE | D2B,2 [G,E]4 [G,C]4 F4 | D2E2 [B,F]4 [A,CF]4 D2ED | C2B,2 C4 [G,C]8 | C2B,2 [E,C]6 E2 G2FE | D2B,2 E4 [B,E]4 [B,E]2[B,DF]2 | [B,EG]2[Gc]2 [DFB]6 AG [DA]2[DG]2 | [DG]2[DA]2 [DFB]8 [DFB]2[EG]2 |]\n[V:V2] z2 G,,2 C,2B,,2 A,,2G,,2 F,,2E,,2 | [C,,G,,C,]2[B,,,F,,B,,]2 [C,,G,,C,]3C,, E,,G,,C,E, [G,,B,,E,G,]2DC | B,2G,2 E,,3B,, [G,,E,]3D, [F,B,D]2C2 | B,2C2 B,,,3G,, A,,C,F,A, [D,F,B,]2CB, | G,2F,2 [C,E,G,]3G, E,D,C,B,, G,,E,,D,,B,,, | C,,2B,,,2 [C,,G,,C,]3C,, G,,C,E,G, CEDC | B,G,E,D, B,E,B,,E,, G,D,G,,B,,, D,,G,,D,F, | G,CEG [B,,F,B,]3[B,,D,B,] [B,,F,B,]3[B,,D,B,] [B,,F,B,]3[B,,D,B,] | [B,,F,B,]3[B,,D,B,] [B,,F,B,]3[A,,A,] [G,,G,][D,,D,][E,,E,][F,,F,] [G,,G,][A,,A,][B,,B,][C,C] |]"
  },
  {
    "id": "time",
    "title": "Time",
    "ensemble": "Solo piano",
    "style": "Lyrical",
    "level": "Easy",
    "about": "piano miniature: left hand root-fifth-octave pattern repeated under a simple right hand, an ostinato loop",
    "abc": "X:1\nT:Time\nC:Drin Ameti\nM:4/4\nL:1/16\nK:Db\n%%score V1 V2\nV:V1 clef=treble name=\"Piano RH\"\nV:V2 clef=bass name=\"Piano LH\"\n[V:V1] z6 d6 c4 | c4 z2 B6 A4 | A4 z2 G6 F4 | F4 z2 =A6 B4 | B4 z2 D6 C4 | C4 z2 B,6 A,4 | A,4 z2 G,6 F,4 | F,4 z2 =A,6 B,4 |]\n[V:V2] B,,2F,2 B,6 B,4 B,2 | G,,2D,2 G,6 G,4 G,2 | D,,2A,,2 D,6 D,4 D,2 | F,,2C,2 F,6 F,4 F,2 | B,,2F,2 B,6 B,4 B,2 | G,,2D,2 G,6 G,4 G,2 | D,,2A,,2 D,6 D,4 D,2 | F,,2C,2 F,6 F,4 F,2 |]"
  },
  {
    "id": "analize",
    "title": "Analize",
    "ensemble": "Solo piano",
    "style": "Classical",
    "level": "Easy",
    "about": "easy 2/4 piano piece: right hand broken-chord eighths answered by short left-hand scale figures",
    "abc": "X:1\nT:Analize\nC:Drin Ameti\nM:2/4\nL:1/16\nK:G\n%%score V1 V2\nV:V1 clef=treble name=\"Piano RH\"\nV:V2 clef=bass name=\"Piano LH\"\n[V:V1] z6 DB | DCA2 AFEC | B,GDB d2DB | DCA2 AFEC | z6 z B | DCA2 AFEC | B,GDB d2DB | DCA2 AFEC | [GB]2 z4 DB | DC[FA]2 AFEC | [B,G]GDB d2DB | DCF2 AFEC |]\n[V:V2] D,2 z6 | D,2E,2 F,2G,2 | z8 | D,2E,2 F,2D,2 | z8 | D,2E,2 F,2G,2 | z8 | D,2E,2 F,2D,2 | z8 | D,2E,2 F,2G,2 | z8 | D,2E,2 F,2 z2 |]"
  },
  {
    "id": "muse",
    "title": "The Muse and The Lover",
    "ensemble": "Flute + piano",
    "style": "Lyrical",
    "level": "Intermediate",
    "about": "flute and piano in 3/4: piano introduction with right-hand sixteenth arpeggios over a held bass, then the flute melody over sustained right-hand chords and left-hand broken chords",
    "abc": "X:1\nT:The Muse and The Lover\nC:Drin Ameti\nM:3/4\nL:1/16\nQ:1/4=71\nK:F\n%%score V1 V2 V3\nV:V1 clef=treble name=\"Flute\"\nV:V2 clef=treble name=\"Piano RH\"\nV:V3 clef=bass name=\"Piano LH\"\n[V:V1] z12 | z12 | z12 | z12 | z8 A2c2 | d4 f2 d'4 c'2 | g8 f2g2 | a4 g2 b4 f2 | d8 A2c2 | d4 f2 d4 c2 | A4 c2 G4 F2 | D4 A2 G4 e2 | d8 A2c2 |]\n[V:V2] z4 dcdf ac'd'c' | afdc dAcG AEFC | D4 dcdf ac'd'c' | afdc dacg AeFc | d12 | [DFAd]6 [DFAd]6 | [G,CEG]6 [G,CEG]6 | [A,CEA]6 [B,DFB]6 | [DFBd]6 [A,DFA]6 | [DF=Bd]6 [DGBd]6 | [A,CFA]6 [G,CEG]6 | [F,A,D]6 [G,=B,DG]6 | [D_GAd]6 [D,_G,A,D]6 |]\n[V:V3] [D,,D,]12 | [D,,D,]12 | [D,,D,]12 | [D,,D,]12 | [D,,D,]12 | D,,2A,,2 D,2F,2 A,2C2 | C,,2G,,2 C,2E,2 G,2C2 | F,,2C,2 F,2G,,2 D,2G,2 | B,,2F,2 B,2F,2 D,2F,2 | G,,2D,2 G,2D,2 =B,,2D,2 | F,,2C,2 F,2C,2 G,2E,2 | B,,2F,2 B,2G,,2 D,2G,2 | D,,2A,,2 C,8 |]"
  },
  {
    "id": "eksperienca",
    "title": "Eksperienca",
    "ensemble": "Flute + piano",
    "style": "Lyrical",
    "level": "Intermediate",
    "about": "flute and piano: piano right hand repeated-note and broken-chord figures, left hand held chords then broken eighths; the flute enters with long notes",
    "abc": "X:1\nT:Eksperienca\nC:Drin Ameti\nM:4/4\nL:1/16\nQ:1/4=70\nK:A\n%%score V1 V2 V3\nV:V1 clef=treble name=\"Flute\"\nV:V2 clef=treble name=\"Piano RH\"\nV:V3 clef=bass name=\"Piano LH\"\n[V:V1] z16 | z16 | z16 | z16 | z16 | z16 | z16 | z4 B4 c4 d4 | f12 a4 | c12 d4 | e12 g4 | d12 c4 | f12 a4 | c'12 a4 | g12 e4 | f16 | f12 a4 | c'12 a4 | e'12 e4 | f16 |]\n[V:V2] c4 c4 d4 Bc3- | c c4 c4 d4 c3- | c c4 c4 d4 c3- | c c4 B4 c4 d3- | d c4 c4 d4 Bc2- | c2 c4 c4 d4 c2- | c2 c4 c4 d4 c2- | c2 c4 B4 c4 d2- | d2cA CAcA CAcA CAcA | CAcA CAcA CAcA CAcA | CAcG CGcG CGcG CGcG | CGcF DFBF DFcF DFdF | DFcA CAcA CAcA CAcA | CAcA CAcA CAcA CAcA | CAcG CGcG CGcG CGcG | CGcF DFBF DFcF DFdF | DFA2 c2A2 c2A2 c2A2 | c2A2 c2A2 c2A2 c2A2 | c2A2 C2A2 C2A2 C2A2 | C2A2 C2A2 C2A2 C2A2 |]\n[V:V3] [F,,C,F,]16 | [A,,E,A,]16 | [C,E,G,]16 | [D,F,A,]16 | F,2C2 A2C2 F,2C2 A2C2 | A,2C2 A2C2 A,2C2 A2C2 | G,2C2 G2C2 G,2C2 G2C2 | F,2D2 F2D2 F,2D2 F2D2 | F,16 | A,16 | C,16 | D,16 | [F,,F,]16 | [A,,A,]16 | [C,,C,]16 | [D,,D,]16 | F,,2C,2 F,2C,2 F,,2C,2 F,2C,2 | A,,2E,2 A,2E,2 A,,2E,2 A,2E,2 | C,2E,2 G,2E,2 C,2E,2 G,2E,2 | D,2F,2 A,2F,2 D,2F,2 A,2F,2 |]"
  },
  {
    "id": "jehona",
    "title": "Dialogue in D minor \"Jehona\"",
    "ensemble": "Piccolo, two flutes + piano",
    "style": "Lyrical",
    "level": "Intermediate",
    "about": "piccolo, two flutes and piano: the flutes answer each other in a dialogue an octave apart, piano right hand off-beat chords, left hand a syncopated bass figure",
    "abc": "X:1\nT:Dialogue in D minor \"Jehona\"\nC:Drin Ameti\nM:4/4\nL:1/16\nQ:1/4=71\nK:F\n%%score V1 V2 V3 V4 V5\nV:V1 clef=treble name=\"Piccolo in C\"\nV:V2 clef=treble name=\"Flute\"\nV:V3 clef=treble name=\"Flute\"\nV:V4 clef=treble name=\"Piano RH\"\nV:V5 clef=bass name=\"Piano LH\"\n[V:V1] z16 | z12 z2 ag | d12 z2 ef | d12 z dag | d12 z def | d12 z2 fg | a3f a2gf e3c e2ef | d6 ef d4 z2 ef | d6 ef d4 z2 fg | a3f a2gf e3c e2ef | d6 ef d4 z2 ef | d6 ef d6 z f |]\n[V:V2] z16 | z16 | z2 ag d12 | z2 ef d12 | z dag d12 | z def d8 z2 de | f3e f2ef g3f g2ag | d2ef d12 | z2 ef d8 z2 de | f3e f2ef g3f g2ag | d2ef d12 | z2 ef d12 |]\n[V:V3] z16 | z16 | z6 ag d8 | d4 z2 ef d8 | d4 z dag d8 | d4 z def d4 z2 FG | A3F A2GF E3C E2EF | D6 z8 z2 | z16 | z16 | z16 | z16 |]\n[V:V4] z4 D4 [CE]4 [DF]4 | z4 D4 [CE]4 [DF]4 | z4 D4 [CE]4 [DF]4 | z4 D4 [CE]4 [DF]4 | z4 D4 [CE]4 [DF]4 | z4 D4 [CE]4 [DF]4 | [FA]4 [FA]4 [EG]4 [EG]4 | z4 D4 [CE]4 [DF]4 | z4 D4 [CE]4 [DF]4 | [FA]4 [FA]4 [EG]4 [EG]4 | z4 D4 [CE]4 [DF]4 | z4 D4 [CE]4 [DF]4 |]\n[V:V5] D,3 A,3 C2 z6 A,,2 | D,3 A,3 C2 z6 A,,2 | D,3 A,3 C2 z6 A,,2 | D,3 A,3 C2 z6 A,,2 | D,3 A,3 C2 z6 A,,2 | D,3 A,3 C2 z6 A,,2 | F,3 C2 CF,2 C,3 G,2 G,A,,2 | D,3 A,3 C2 z6 A,,2 | D,3 A,3 C2 z6 A,,2 | F,3 C2 CF,2 C,3 G,2 G,A,,2 | D,3 A,3 C2 z6 A,,2 | D,3 A,3 C2 z6 A,,2 |]"
  },
  {
    "id": "strings",
    "title": "String sketch",
    "ensemble": "String orchestra",
    "style": "Lyrical",
    "level": "Easy",
    "about": "string orchestra chorale: violins 1 melody, inner strings and basses in sustained whole notes, basses doubling cellos an octave lower",
    "abc": "X:1\nT:String sketch\nC:Drin Ameti\nM:4/4\nL:1/16\nK:Ab\n%%score V1 V2 V3 V4 V5\nV:V1 clef=treble name=\"Violins 1\"\nV:V2 clef=treble name=\"Violins 2\"\nV:V3 clef=alto name=\"Violas\"\nV:V4 clef=bass name=\"Violoncellos\"\nV:V5 clef=bass name=\"Contrabasses\"\n[V:V1] z8 c4 e4 | f12 a2g2 | f12 e4 | f16 | z8 c4 e4 | f12 a2g2 | [Bb]12 g4 | [cc']16 |]\n[V:V2] z16 | F16 | F16 | F16 | F16 | F16 | F16 | =E16 |]\n[V:V3] z16 | A,16 | =D16 | A,16 | =D16 | A,16 | =D16 | C16 |]\n[V:V4] z16 | F,16 | B,16 | F,16 | B,16 | F,16 | B,16 | G,16 |]\n[V:V5] z16 | F,,16 | B,,16 | F,,16 | B,,16 | F,,16 | B,,16 | G,,16 |]"
  }
];
