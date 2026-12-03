# Running the generator

For a person on the team with an Adobe Animate licence. **Agents must not run this.**

1. Clone this repository and open Adobe Animate. Close any documents you have open.
2. Choose **Commands › Run Command…** and pick `tools/animate-jsfl/generate.jsfl` from the
   clone (or drag the file onto Animate's window). To make only some cases, first set `ONLY`
   at the top of the script, for example `var ONLY = /^motion-/;`.
3. Animate makes each case under `animate/<case>/` in the clone and prints a summary in the
   Output panel. `animate/PROVENANCE.json` lists the cases made and any that failed, with the
   error.
4. For each case, open `<case>.expect.json` and check that `tweenType` is what the case asked
   for (a motion tween reads back as Animate's motion tween type, not a classic one) and that
   `keysAsAnimateHasThem` matches `keys`. Look at the `frames/` pictures.
5. Regenerate the manifest and commit the case folders, `PROVENANCE.json` and `SHA256SUMS`
   together:

   ```sh
   find animate -type f | LC_ALL=C sort | xargs sha256sum > SHA256SUMS
   ```

If a case fails or comes out different from what it asks for, say so in the pull request (or
fix the script there): the script is written from Animate's public JavaScript API
documentation without running it, so its first run is also its review.

The files must contain nothing but what the script draws: no imported images or sounds, no
templates, and Animate's default document settings apart from the ones the script sets.
