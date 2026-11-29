\version "2.24.0"
#(set-global-staff-size 20)
\header { tagline = ##f copyright = "© DriniArranges" }
\paper {
  #(set-paper-size "a4")
  top-margin = 12\mm bottom-margin = 12\mm left-margin = 15\mm right-margin = 15\mm
  ragged-last-bottom = ##t
  system-system-spacing = #'((basic-distance . 14) (minimum-distance . 8) (padding . 2) (stretchability . 60))
  score-markup-spacing.basic-distance = #10
  markup-system-spacing.basic-distance = #12
  print-first-page-number = ##f
  oddHeaderMarkup = \markup \fill-line { \unless \on-first-page-of-part \italic \fromproperty #'header:title \if \should-print-page-number \fromproperty #'page:page-number-string }
  evenHeaderMarkup = \markup \fill-line { \if \should-print-page-number \fromproperty #'page:page-number-string \unless \on-first-page-of-part \italic \fromproperty #'header:title }
  oddFooterMarkup = \markup \fill-line { \abs-fontsize #8 \fromproperty #'header:copyright }
  evenFooterMarkup = \markup \fill-line { \abs-fontsize #8 \fromproperty #'header:copyright }
}
\layout {
  \context { \Score
    \override MetronomeMark.font-size = #0
    \override VoltaBracket.font-size = #-1
  }
  \context { \Staff \consists "Merge_rests_engraver" \override TimeSignature.style = #'numbered }
  \context { \DrumStaff \override TimeSignature.style = #'numbered }
  \context { \Lyrics \override LyricText.font-size = #0 }
}
\bookpart {
  \header { title = "Carol" subtitle = "Violin 1" composer = "Trad." arranger = "arr. DriniArranges" }
  \score {
  <<
  \new Staff = "v0-staff" \with { instrumentName = "Violin 1" shortInstrumentName = "Vln. 1" } \new Voice = "v0" {
    \clef treble \key g \minor \time 3/4 \tempo 4 = 96 \compressEmptyMeasures
    bes'4\mf^\markup \italic "dolce"( a'8. bes'16) g'4\< |
    \set Score.repeatCommands = #'(start-repeat) \grace { a'8 } bes'2 c''4\!\trill |
    \set Score.repeatCommands = #'((volta "1.")) d''2.\fermata |
    \set Score.repeatCommands = #'((volta #f) (volta "2.") end-repeat) \tuplet 3/2 { d''8 es''8 d''8 } c''4 bes'4 |
    \set Score.repeatCommands = #'((volta #f)) bes'4 a'4 g'4 |
    f'2. |
    g'2. \bar "|." |
  }
  \new Lyrics \lyricsto "v0" { \set ignoreMelismata = ##t "Sing" -- "ing" "all" "the" "day" "long" "so" -- "ong" _ _ _ _ _ _ _ _ _ }
  >>
  \layout { }
  }
}
\bookpart {
  \header { title = "Carol" subtitle = "Clarinet" composer = "Trad." arranger = "arr. DriniArranges" }
  \score {
  <<
  \new Staff = "v0-staff" \with { instrumentName = "Clarinet" shortInstrumentName = "Cl." } \new Voice = "v0" { \transposition bes \transpose bes c' {
    \clef treble \key g \minor \time 3/4 \tempo 4 = 96 \compressEmptyMeasures
    r2. |
    \set Score.repeatCommands = #'(start-repeat) c''4\p-. d''4-> es''4-- |
    \set Score.repeatCommands = #'((volta "1.")) d''2. |
    \set Score.repeatCommands = #'((volta #f) end-repeat) d''2. |
    d''4 c''4 bes'4 |
    a'2. |
    bes'2. \bar "|." |
  } }
  >>
  \layout { }
  }
}
\bookpart {
  \header { title = "Carol" subtitle = "Piano" composer = "Trad." arranger = "arr. DriniArranges" }
  \score {
  <<
  \new PianoStaff \with { instrumentName = "Piano" shortInstrumentName = "Pno." } <<
  \new Staff = "v0-staff" \new Voice = "v0" {
    \clef treble \key g \minor \time 3/4 \tempo 4 = 96 \compressEmptyMeasures
    <g' bes' d''>2.\mp^\markup \sans \concat { "Gm" } |
    \set Score.repeatCommands = #'(start-repeat) <fis'! a' c''>2.^\markup \sans \concat { "D7/F" \raise #0.6 \fontsize #-3 \sharp } |
    \set Score.repeatCommands = #'((volta "1.")) <g' bes' d''>2.^\markup \sans \concat { "Gm" } |
    \set Score.repeatCommands = #'((volta #f) (volta "2.") end-repeat) <d' f' a'>2.^\markup \sans \concat { "B" \raise #0.5 \fontsize #-2 \flat "maj7" } |
    \set Score.repeatCommands = #'((volta #f)) <g' bes' d''>2. |
    <f' a' c''>2. |
    <g' bes' d''>2. \bar "|." |
  }
  \new Staff = "v1-staff" \new Voice = "v1" {
    \clef bass \key g \minor \time 3/4 \compressEmptyMeasures
    g,2.~ |
    g,2. |
    d2. |
    d2. |
    g2. |
    f2. |
    g,2.\fermata |
  }
  >>
  >>
  \layout { }
  }
}
