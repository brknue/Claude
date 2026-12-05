# Simple Circuits

A plain, black-and-white electronics course. It is the simple version of [Spark Lab](../spark-lab/).

Live: https://brknue.github.io/Claude/simple-circuits/

- **24 lessons**, from what electricity is to transistors, the 555 timer and logic gates. Each has line-drawn circuit diagrams and one check question.
- **Calculators** for:
  - Ohm's law
  - the resistor for an LED
  - voltage dividers
  - series and parallel resistors
  - RC time
  - the 555 timer as a flasher
  - battery life
  - the resistor colour code, in both directions
- **Circuit solver**: type a circuit in as a list of named parts between nodes. It works out every voltage, current and power, and warns about burnt LEDs, short circuits and overloaded resistors. Circuits can be saved, exported and imported.

It is one file (`index.html`) with no external fonts, scripts or tracking. Progress and saved circuits stay in this browser (`localStorage`, keys that start with `simple-circuits:`). There is a light and a dark mode.
