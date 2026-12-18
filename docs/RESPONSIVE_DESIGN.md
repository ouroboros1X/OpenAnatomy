# Responsive design

The explorer uses viewport units and bounded overlays. Wide screens get persistent systems and model context. Below 850 px or 570 px height the context rail yields space to the anatomy. Systems open from the bottom action bar. Below 580 px the header compacts, the inspector becomes a bottom sheet and library grids reduce to two columns. Height-based rules keep the toolbar clear of the stage in landscape. Touch coarse-pointer rules increase the size of major controls.

The browser suite checks viewport extent, the canvas, header and explosion dock at 1920×1080, 1024×768, 768×1024, 390×844, 320×568 and 844×390. Test inputs use CSS dimensions and Chrome device emulation. Compact viewing is covered by the browser report and physical device evaluation remains open. [Browser output](evidence/phase4/interface.jsonl)

Dock orientation and side placement are desktop preferences. On narrow screens the tools move to a horizontal strip. The systems rail and information sheet use CSS bounds to avoid horizontal page scrolling.

Earlier Chrome runs intermittently showed a blank anatomy frame after rotating from 320×568 to 844×390. The final rerun rendered the skeleton on resize and after changing the camera preset. Physical-device rotation remains unverified. [Visual evidence](VISUAL_REGRESSION_REPORT.md)
