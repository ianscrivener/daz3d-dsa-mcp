# Taxonomy of the Internal Daz3D API 


![alt text](image.png)

Six top-level domains, roughly in dependency order (you can't render what you haven't lit):

**Scene** — the container. Load, save, reset, list contents, manage the node tree. This is your "filesystem" for everything else.

**Objects & transforms** — position, rotate, scale, parent/child hierarchy, morphs. The bread and butter of anything spatial.

**Characters & figures** — Genesis-specific layer on top of objects. Clothing fit, skeleton, pose presets, expression morphs. Deserves its own category because it's so Genesis-centric and morph-heavy.

**Materials & shaders** — surface properties, textures, Iray vs 3Delight shader differences. Tricky because Iray and 3Delight surface properties don't map 1:1.

**Lighting** — lights plus HDRI environment. Separating this from scene keeps the verbs clean.

**Camera** — FOV, DOF, active camera, presets. Small surface area but crucial for render composition.

**Animation & timeline** — keyframes, frame range, BVH import. This is where things get stateful and trickier to poll-drive.

**Render & output** — the terminal operation. Sync vs async matters a lot here for your polling architecture.

A few things worth noting before you get deep into design: the **async boundary** is your biggest challenge — renders can take minutes, and animations longer. Your polling loop will need a job/status model, not just fire-and-read. Also, **Iray vs 3Delight** create parallel surface APIs that complicate the materials domain. Worth deciding if you'll abstract over both or target one.

Which of these domains feels most interesting to dig into first?