import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const source = fs.readFileSync('components/hsk/HskNovuExperience.tsx', 'utf8');

test('frame worker reads only edge strips and preserves edge colors', async () => {
  const factory = source.slice(source.indexOf('function createFrameEncoderWorkerScript'), source.indexOf('function renderChars'))
    .replace('(): string', '()');
  const script = vm.runInNewContext(`${factory}\ncreateFrameEncoderWorkerScript()`);
  for (const width of [1920, 3]) {
    const reads: number[][] = [];
    let closed = 0;
    let message: { leftColor: string; rightColor: string } | undefined;
    const self = { onmessage: async (event: unknown) => { void event; }, postMessage: (value: typeof message) => { message = value; } };
    vm.runInNewContext(script, {
      self,
      OffscreenCanvas: class {
        constructor(public width: number, public height: number) {}
        getContext() {
          return {
            drawImage() {},
            getImageData(x: number, y: number, w: number, h: number) {
              reads.push([x, y, w, h]);
              const data = new Uint8ClampedArray(w * h * 4);
              for (let i = 0; i < data.length; i += 4) {
                data[i] = x === 0 ? 10 : 40;
                data[i + 1] = 20;
                data[i + 2] = 30;
                data[i + 3] = 255;
              }
              return { data };
            },
          };
        }
        async convertToBlob() { return {}; }
      },
    });
    await self.onmessage({ data: { index: 0, time: 0, frame: {
      displayWidth: width, displayHeight: 1080, close() { closed++; },
    } } });
    const edgeWidth = Math.min(4, width);
    assert.deepEqual(reads, [[0, 0, edgeWidth, 1080], [width - edgeWidth, 0, edgeWidth, 1080]]);
    assert.equal(message?.leftColor, 'rgb(10,20,30)');
    assert.equal(message?.rightColor, width <= 4 ? 'rgb(10,20,30)' : 'rgb(40,20,30)');
    assert.equal(closed, 1);
  }
});

for (const name of ['startImageBlendPipeline', 'startFallbackCapture']) {
  test(`${name} does nothing after unmount`, () => {
    const match = source.match(new RegExp(`const ${name} = \\(\\) => \\{([\\s\\S]*?)\\n    \\};`));
    assert.ok(match);
    // No DOM or image APIs are supplied: any post-unmount setup must fail.
    const script = ts.transpileModule(`(() => {${match[1]}\n})()`, {
      compilerOptions: { target: ts.ScriptTarget.ES2022 },
    }).outputText;
    vm.runInNewContext(script, { destroyed: true });
  });
}
