(() => {
  const word = document.querySelector('.jelly-word');
  if (!word) return;

  const canvas = word.querySelector('canvas');
  const buttons = [...word.querySelectorAll('.jelly-letter')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const wordStyle = getComputedStyle(word);
  const atlasWidth = Number(wordStyle.getPropertyValue('--atlas-width'));
  const atlasUrl = word.dataset.atlas;
  const letters = buttons.map(button => ({
    button,
    art: button.firstElementChild,
    start: Number(button.style.getPropertyValue('--letter-start')) / atlasWidth,
    width: Number(button.style.getPropertyValue('--letter-width')) / atlasWidth,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    anchorX: 0.5,
    anchorY: 0.5,
    pointer: null
  }));

  let renderer;
  let entranceAnimations = [];
  let frame = 0;
  let previousTime = 0;
  const clamp = (value, limit) => Math.max(-limit, Math.min(value, limit));

  // Tiny steps keep the spring consistent on fast and slow displays.
  function updateSpring(letter, delta) {
    const steps = Math.max(1, Math.ceil(delta * 240));
    const step = delta / steps;
    for (let i = 0; i < steps; i++) {
      letter.vx -= (350 * letter.x + 15 * letter.vx) * step;
      letter.vy -= (350 * letter.y + 15 * letter.vy) * step;
      letter.x += letter.vx * step;
      letter.y += letter.vy * step;
    }
    if (Math.hypot(letter.x, letter.y) < 0.17 && Math.hypot(letter.vx, letter.vy) < 2) {
      letter.x = letter.y = letter.vx = letter.vy = 0;
    }
  }

  function paint() {
    if (renderer) {
      renderer(letters);
      return;
    }

    for (const letter of letters) {
      const stretch = Math.min(0.65, Math.hypot(letter.x, letter.y) / word.clientHeight);
      const angle = Math.atan2(letter.y, letter.x);
      letter.art.style.transform = stretch
        ? 'translate(' + letter.x * 0.58 + 'px,' + letter.y * 0.58 + 'px) ' +
          'rotate(' + angle + 'rad) scale(' + (1 + stretch) + ',' + (1 - stretch * 0.34) +
          ') rotate(' + -angle + 'rad)'
        : '';
    }
  }

  function tick(time) {
    const delta = previousTime ? Math.min((time - previousTime) / 1000, 0.035) : 0;
    previousTime = time;
    let moving = false;
    for (const letter of letters) {
      if (letter.pointer !== null) continue;
      updateSpring(letter, delta);
      moving ||= Boolean(letter.x || letter.y || letter.vx || letter.vy);
    }
    paint();
    frame = moving ? requestAnimationFrame(tick) : 0;
    if (!moving) previousTime = 0;
  }

  function animate() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function release(letter, event) {
    if (letter.pointer !== event.pointerId) return;
    letter.pointer = null;
    letter.button.removeAttribute('data-held');
    if (motion.matches) {
      letter.x = letter.y = letter.vx = letter.vy = 0;
    } else {
      // Let go of the stretched material with a little of the hand's momentum.
      const recent = event.type === 'pointerup' && event.timeStamp - letter.lastMove < 55;
      letter.vx = recent ? clamp(letter.vx * 0.24, 430) : 0;
      letter.vy = recent ? clamp(letter.vy * 0.24, 430) : 0;
    }
    animate();
  }

  for (const letter of letters) {
    const { button, art } = letter;

    button.addEventListener('pointerdown', event => {
      if (event.button !== 0 || letter.pointer !== null) return;
      const rect = button.getBoundingClientRect();
      letter.pointer = event.pointerId;
      letter.originX = event.clientX - letter.x;
      letter.originY = event.clientY - letter.y;
      letter.anchorX = (event.clientX - rect.left) / rect.width;
      letter.anchorY = (event.clientY - rect.top) / rect.height;
      letter.lastMove = event.timeStamp;
      letter.vx = letter.vy = 0;
      art.style.transformOrigin = letter.anchorX * 100 + '% ' + letter.anchorY * 100 + '%';
      button.setAttribute('data-held', '');
      button.setPointerCapture(event.pointerId);
      animate();
    });

    button.addEventListener('pointermove', event => {
      if (letter.pointer !== event.pointerId) return;
      const dx = event.clientX - letter.originX;
      const dy = event.clientY - letter.originY;
      const distance = Math.hypot(dx, dy);
      const limit = Math.min(128, word.clientHeight * (motion.matches ? 0.25 : 0.67));
      const resistance = distance ? Math.tanh(distance / limit) * limit / distance : 1;
      const x = dx * resistance;
      const y = dy * resistance;
      const elapsed = Math.max(8, event.timeStamp - letter.lastMove) / 1000;
      letter.vx = (x - letter.x) / elapsed;
      letter.vy = (y - letter.y) / elapsed;
      letter.x = x;
      letter.y = y;
      letter.lastMove = event.timeStamp;
      animate();
    });

    button.addEventListener('pointerup', event => release(letter, event));
    button.addEventListener('pointercancel', event => release(letter, event));
    button.addEventListener('lostpointercapture', event => release(letter, event));
    button.addEventListener('click', event => {
      if (event.detail !== 0 || motion.matches || letter.pointer !== null) return;
      letter.anchorX = 0.55;
      letter.anchorY = 0.3;
      art.style.transformOrigin = '55% 30%';
      letter.y = -word.clientHeight * 0.21;
      letter.vx = letter.vy = 0;
      animate();
    });
  }

  motion.addEventListener('change', () => {
    if (motion.matches) finishEntrance();
    for (const letter of letters) {
      letter.x = letter.y = letter.vx = letter.vy = 0;
    }
    paint();
  });

  const atlas = new Image();
  const resizeObserver = new ResizeObserver(paint);

  function showRenderer() {
    if (renderer || word.hasAttribute('data-entrance') || !atlas.naturalWidth) return;
    renderer = createRenderer(canvas, atlas);
    if (renderer) {
      paint();
      word.classList.add('jelly-has-canvas');
      resizeObserver.observe(word);
    }
  }

  function finishEntrance() {
    delete word.dataset.entrance;
    for (const animation of entranceAnimations) animation.cancel();
    entranceAnimations = [];
    for (const button of buttons) button.disabled = false;
    showRenderer();
  }

  function dropLetters() {
    if (word.dataset.entrance !== 'loading') return;
    const box = word.getBoundingClientRect();
    const height = Math.ceil(box.height + Math.max(0, box.top));
    const rebound = Math.max(8, Math.min(18, box.height * 0.09));
    word.dataset.entrance = 'falling';
    entranceAnimations = buttons.map((button, index) => {
      const tilt = (index % 2 === 0 ? -1 : 1) * (6 + index % 3 * 2);
      return button.animate([
        {
          transform: `translateY(-${height}px) rotate(${tilt}deg) scale(.98, 1.03)`,
          easing: 'cubic-bezier(.5, .05, .82, .52)'
        },
        {
          transform: `translateY(${rebound * 0.28}px) rotate(${-tilt * 0.28}deg) scale(1.10, .89)`,
          offset: 0.59,
          easing: 'cubic-bezier(.18, .72, .42, 1)'
        },
        {
          transform: `translateY(-${rebound}px) rotate(${tilt * 0.17}deg) scale(.98, 1.04)`,
          offset: 0.76,
          easing: 'cubic-bezier(.45, 0, .78, .55)'
        },
        {
          transform: 'translateY(1px) scale(1.025, .98)',
          offset: 0.91,
          easing: 'ease-out'
        },
        { transform: 'none' }
      ], {
        duration: 710 + index % 3 * 23,
        delay: index * 49,
        fill: 'backwards'
      });
    });
    Promise.allSettled(entranceAnimations.map(animation => animation.finished)).then(finishEntrance);
  }

  atlas.addEventListener('load', () => {
    if (word.dataset.entrance !== 'loading') {
      showRenderer();
    } else if (document.readyState === 'complete') {
      dropLetters();
    } else {
      window.addEventListener('load', dropLetters, { once: true });
    }
  });
  atlas.addEventListener('error', finishEntrance, { once: true });

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    renderer = undefined;
    word.classList.remove('jelly-has-canvas');
    paint();
  });

  canvas.addEventListener('webglcontextrestored', showRenderer);

  if (motion.matches || typeof buttons[0]?.animate !== 'function' || !word.hasAttribute('data-entrance')) {
    finishEntrance();
  } else {
    word.dataset.entrance = 'loading';
  }
  atlas.src = atlasUrl;

  function createRenderer(canvas, image) {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false });
    if (!gl) return;

    const vertexSource = `
      attribute vec2 a_uv;
      uniform vec2 u_resolution;
      uniform vec4 u_box;
      uniform vec2 u_atlas;
      uniform vec2 u_pull;
      uniform vec2 u_anchor;
      varying vec2 v_uv;

      void main() {
        vec2 local = a_uv * u_box.zw;
        vec2 delta = local - u_anchor * u_box.zw;
        float strength = length(u_pull);
        vec2 direction = u_pull / max(strength, 0.001);
        vec2 across = vec2(-direction.y, direction.x);
        float lengthwise = max(1.0, dot(abs(direction), u_box.zw));
        float widthwise = max(1.0, dot(abs(across), u_box.zw));
        float side = dot(delta, across);
        float grip = 0.62 + 0.38 * exp(-5.0 * pow(abs(side) / widthwise, 2.0));
        float weight = 0.14 + 0.86 * smoothstep(-0.82 * lengthwise, 0.0, dot(delta, direction));
        float taper = min(0.27, strength / lengthwise * 0.37);
        vec2 stretch = u_pull * (weight * grip) - across * side * (taper * weight);
        vec2 position = (u_box.xy + local + stretch) / u_resolution;
        gl_Position = vec4(position.x * 2.0 - 1.0, 1.0 - position.y * 2.0, 0.0, 1.0);
        v_uv = vec2(u_atlas.x + a_uv.x * u_atlas.y, a_uv.y);
      }
    `;
    const fragmentSource = `
      precision mediump float;
      uniform sampler2D u_texture;
      varying vec2 v_uv;
      void main() {
        gl_FragColor = texture2D(u_texture, v_uv);
      }
    `;

    function shader(type, source) {
      const result = gl.createShader(type);
      gl.shaderSource(result, source);
      gl.compileShader(result);
      if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) {
        gl.deleteShader(result);
        return null;
      }
      return result;
    }

    const vertex = shader(gl.VERTEX_SHADER, vertexSource);
    const fragment = shader(gl.FRAGMENT_SHADER, fragmentSource);
    if (!vertex || !fragment) return;
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    const uniforms = Object.fromEntries(
      ['resolution', 'box', 'atlas', 'pull', 'anchor', 'texture'].map(name => [
        name, gl.getUniformLocation(program, 'u_' + name)
      ])
    );

    const columns = 16;
    const rows = 24;
    const vertices = [];
    const indices = [];
    for (let row = 0; row <= rows; row++) {
      for (let col = 0; col <= columns; col++) {
        vertices.push(col / columns, row / rows);
        if (col === columns || row === rows) continue;
        const index = row * (columns + 1) + col;
        const next = index + columns + 1;
        indices.push(index, index + 1, next, next, index + 1, next + 1);
      }
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    const uv = gl.getAttribLocation(program, 'a_uv');
    gl.enableVertexAttribArray(uv);
    gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.uniform1i(uniforms.texture, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    return function render(letters) {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const pixelWidth = Math.round(width * ratio);
      const pixelHeight = Math.round(height * ratio);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
        gl.viewport(0, 0, pixelWidth, pixelHeight);
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uniforms.resolution, width, height);

      const wordBox = word.getBoundingClientRect();
      const canvasBox = canvas.getBoundingClientRect();
      const insetX = wordBox.left - canvasBox.left;
      const insetY = wordBox.top - canvasBox.top;
      // Draw the moving letters above their neighbors.
      const ordered = letters.filter(letter => !letter.x && !letter.y)
        .concat(letters.filter(letter => letter.x || letter.y));
      for (const letter of ordered) {
        gl.uniform4f(uniforms.box, insetX + letter.start * wordBox.width, insetY,
          letter.width * wordBox.width, wordBox.height);
        gl.uniform2f(uniforms.atlas, letter.start, letter.width);
        gl.uniform2f(uniforms.anchor, letter.anchorX, letter.anchorY);
        gl.uniform2f(uniforms.pull, letter.x, letter.y);
        gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
      }
    };
  }
})();

