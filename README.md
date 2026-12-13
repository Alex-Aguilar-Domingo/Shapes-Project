# Shapes Project

[Open the live demo](https://alex-aguilar-domingo.github.io/Shapes-Project/)

Interactive geometry editor by Alejandro Aguilar Domingo. Each shape has its own page and two construction methods.

![Rectangle editor with the original outline and transformed measurements](editor-preview.jpg)

## Run locally

Open `index.html` in a browser or run `python3 -m http.server 8000` from this folder and open `http://localhost:8000`.

## What to try

- Draw a rectangle from dimensions or vertices, a circle from a radius or diameter, a triangle from dimensions or vertices, or a heart from dimensions or its bounds.
- Drag the shape with a mouse or touch. Enable grid snapping to align its center to the grid. The X and Y fields give exact movement and work with the keyboard.
- Scale any shape and rotate rectangles and triangles around their center. Compare the result with the dashed outline and original measurements.

## From Java to the web

The Java console exercise represented axis-aligned rectangles with opposite corners and translated them by adding an X/Y offset. This version keeps those operations and extends them to four shapes. JavaScript computes geometry and measurements, SVG draws them on a Cartesian plane, and CSS supplies the original five-color palette. The site uses static HTML, CSS and JavaScript. Formspree handles feedback delivery.

## Tests

Run `node --test editor.test.cjs` to check geometry and editor interactions.
