\version "2.24.0"
#(set-global-staff-size 19)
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
  \header { title = "Spring" subtitle = "Guitar + drums" composer = "Vivaldi" arranger = "arr. DriniArranges" }
  \score {
  <<
  \new StaffGroup <<
  \new Staff = "v0-staff" \with { instrumentName = "Guitar" shortInstrumentName = "Gtr." } \new Voice = "v0" { \transpose c' c {
    \clef "treble_8" \key g \major \time 4/4 \tempo 4 = 110
    g'4\mf^\markup \sans \concat { "G" } b'4 d''4 b'4 |
    a'4^\markup \sans \concat { "D7" } fis'4 d'2 |
    e'4^\markup \sans \concat { "Cmaj7" } g'4 c''4 g'4 |
    g'1\fermata^\markup \sans \concat { "G" } |
    b'4^\markup \sans \concat { "Em" } e''4 g''4 e''4 |
    c''4^\markup \sans \concat { "Am" } a'4 e'2 |
    fis'4^\markup \sans \concat { "D" } a'4 d''4 c''4 |
    g'1^\markup \sans \concat { "G" } \bar "|." |
  } }
  \new DrumStaff \with { instrumentName = "Drums" shortInstrumentName = "Dr." } \drummode {
    \time 4/4
    <hhc bd>8\mp hhc8 <hhc sn>8 hhc8 <hhc bd>8 hhc8 <hhc sn>8 hhc8 |
    <hhc bd>8 hhc8 <hhc sn>8 hhc8 <hhc bd>8 <hhc bd>8 <hhc sn>8 hhc8 |
    <hhc bd>8 hhc8 <hhc sn>8 hhc8 <hhc bd>8 hhc8 tomh16 tomml16 sn16 tomfh16 |
    <cymc bd>1\fermata |
    <hhc bd>8 hhc8 <hhc sn>8 hhc8 <hhc bd>8 hhc8 <hhc sn>8 hhc8 |
    <hhc bd>8 hhc8 <hhc sn>8 hhc8 <hhc bd>8 <hhc bd>8 <hhc sn>8 hhc8 |
    <hhc bd>8 hhc8 <hhc sn>8 hhc8 <hhc bd>8 hhc8 <hhc sn>8 hhc8 |
    <cymc bd>1 |
  }
  >>
  >>
  \layout { }
  }
}
