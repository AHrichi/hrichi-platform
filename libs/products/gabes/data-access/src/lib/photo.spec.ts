import { fitWithin, preparePhoto, type PhotoTools } from './photo';

describe('fitWithin', () => {
  it('shrinks the longer side to 1600 px and never enlarges', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

describe('preparePhoto', () => {
  function tools(
    made: string,
  ): PhotoTools & { drawn: number[]; closed: boolean } {
    const t = {
      drawn: [] as number[],
      closed: false,
      async decode() {
        return {
          width: 4032,
          height: 3024,
          draw: (_ctx: unknown, w: number, h: number) => t.drawn.push(w, h),
          close: () => {
            t.closed = true;
          },
        };
      },
      async encode(_w: number, _h: number, draw: (ctx: never) => void) {
        draw({} as never);
        return new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: made });
      },
    };
    return t as never;
  }

  it('draws the photo at its fitted size and returns JPEG bytes', async () => {
    const t = tools('image/jpeg');
    const photo = await preparePhoto(new Blob(['x']), t);
    expect(t.drawn).toEqual([1600, 1200]);
    expect(photo).toMatchObject({
      type: 'image/jpeg',
      width: 1600,
      height: 1200,
    });
    expect(photo.bytes.byteLength).toBe(3);
    expect(t.closed).toBe(true);
  });

  it('refuses what the browser silently made as PNG instead', async () => {
    const t = tools('image/png');
    await expect(preparePhoto(new Blob(['x']), t)).rejects.toThrow(
      /not a JPEG/,
    );
    expect(t.closed).toBe(true);
  });
});
