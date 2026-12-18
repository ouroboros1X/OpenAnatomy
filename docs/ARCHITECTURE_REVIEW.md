# Architecture review

Browser and Linux desktop share the same frontend. WebGL currently depends on Three.js materials, custom state textures, shader clipping, CPU picking and one worker per live scene. Replacing this path with WebGPU would require validating shader translation, clipping, repeated viewports and native WebKit compatibility. WebGPU remains a research option. The measured WebGL path provides an evidence-backed baseline. [MDN WebGPU compatibility](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API)

Compare, medical and education panels now load on demand online, and the service worker installs their chunks into its matched build for offline use. Technique choice prioritizes correctness, idle work reduction and retaining existing source IDs. The native wrapper isolates local runtime services from presentation.
