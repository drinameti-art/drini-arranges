export const sampleScoreAbc = `X:1
M:4/4
L:1/4
Q:1/4=96
K:G
%%score {P S}
V:P clef=treble name="Primo"
V:S clef=bass name="Secondo"
[V:P] !mf! G A B d | c B A G | B d e d | c B A2 | G A B d | e d c B | A B c A | !fermata!G4 |]
[V:S] !mf! G,2 D,2 | G,2 D,2 | G,2 D,2 | D,2 D,2 | G,2 D,2 | G,2 G,2 | D,2 D,2 | !fermata!G,4 |]
`;

/** The score the Studio opens with: Greensleeves (traditional) for string quartet, written in Drini's style. */
export const studioExampleAbc = `X:1
T:Greensleeves — String quartet
M:3/4
L:1/8
Q:1/4=84
K:Am
%%score V1 V2 V3 V4
V:V1 clef=treble name="Violin 1"
V:V2 clef=treble name="Violin 2"
V:V3 clef=alto name="Viola"
V:V4 clef=bass name="Cello"
[V:V1] !mp! z4 A2 | c4 d2 | e3 f e2 | d4 B2 | G3 A B2 | c4 A2 | A3 ^G A2 | B4 ^G2 | E4 A2 | !mf! c4 d2 | e3 f e2 | d4 B2 | G3 A B2 | c3 B A2 | ^G3 ^F ^G2 | !p! !fermata!A6 |]
[V:V2] !mp! z4 E2 | A4 B2 | c3 d c2 | B4 G2 | E3 ^F G2 | A4 E2 | E6 | ^G4 E2 | E4 E2 | !mf! A4 B2 | c3 d c2 | B4 G2 | E3 ^F G2 | A3 G E2 | E3 D E2 | !p! !fermata!E6 |]
[V:V3] !mp! z4 C2 | E6 | G6 | D6 | G,6 | C6 | B,6 | B,6 | B,6 | !mf! E6 | G6 | D6 | G,6 | C6 | B,6 | !p! !fermata!C6 |]
[V:V4] !mp! z6 | A,4 E,2 | C,4 G,2 | G,,4 D,2 | E,4 B,,2 | A,,4 C,2 | E,4 B,,2 | E,4 B,,2 | E,4 B,,2 | !mf! A,,4 E,2 | C,4 G,2 | G,,4 D,2 | E,4 B,,2 | A,,4 C,2 | E,4 B,,2 | !p! !fermata!A,,6 |]
`;
