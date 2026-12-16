namespace FudgeCore {

  const SHADOW_INDEX: unique symbol = Symbol("shadowIndex");

  const mtxTextureSpaceConversion: Matrix4x4 = new Matrix4x4().set(
    0.5, 0.0, 0.0, 0.0,
    0.0, 0.5, 0.0, 0.0,
    0.0, 0.0, 0.5, 0.0,
    0.5, 0.5, 0.5, 1.0
  );

  const directions: Vector3[] = [
    new Vector3(1, 0, 0), new Vector3(-1, 0, 0),
    new Vector3(0, 1, 0), new Vector3(0, -1, 0),
    new Vector3(0, 0, 1), new Vector3(0, 0, -1)
  ];

  const ups: Vector3[] = [
    new Vector3(0, -1, 0), new Vector3(0, -1, 0),
    new Vector3(0, 0, 1), new Vector3(0, 0, -1),
    new Vector3(0, -1, 0), new Vector3(0, -1, 0)
  ];

  const frustumCorners: Vector3[] = new Array(8).fill(null).map(() => Recycler.get(Vector3));

  /**
   * Manages {@link ComponentLight} data to be transmitted during rendering.
   * @internal
   * @authors Jonas Plotzky, HFU, 2025
   */
  export abstract class RenderWebGLComponentLight {
    public static fboShadowMap: WebGLFramebuffer;
    public static texShadowMap: WebGLTexture;

    static readonly #MAX_SHADOW_FILTER_SAMPLE_COUNT: number = 32;

    static #shadowTextureSize: number;
    static #shadowTextureLayers: number = 20; // dir/spot = 1 slot, point = 6 layers, needs to stay in sync with the in shader definition of SHADOW_TEXTURE_LAYERS

    static #shadowFilterQuality: SHADOW_FILTER_QUALITY;
    static #shadowFilterSampleCount: number;
    static #shadowFilterRadius: number;

    static #bufferLights: WebGLBuffer;
    static #dataLights: Float32Array;

    static #dataLightsHeader: Uint32Array;
    static #dataLightsAmbient: Float32Array;
    static #dataLightsDirectional: Float32Array;
    static #dataLightsSpot: Float32Array;
    static #dataLightsPoint: Float32Array;

    static #shadowLightsDirectional: RecycableArray<ComponentLight> = new RecycableArray();
    static #shadowLightsSpot: RecycableArray<ComponentLight> = new RecycableArray();
    static #shadowLightsPoint: RecycableArray<ComponentLight> = new RecycableArray();

    static #bufferShadows: WebGLBuffer;
    static #dataShadows: Float32Array;

    static #dataShadowHeader: DataView;
    static #dataShadowKernel: Float32Array;
    static #dataShadowMatrices: Float32Array;
    static #dataShadowParameters: Float32Array;

    static #shadowMaterials: Map<typeof Shader, Material> = new Map();

    static readonly #VECTOR4_SIZE: number = 4;
    static readonly #MATRIX4_SIZE: number = 16;
    static readonly #SHADOW_STRUCT_SIZE: number = 8;
    static readonly #SHADOW_HEADER_SIZE: number = 4;
    static readonly #LIGHT_STRUCT_SIZE: number = RenderWebGLComponentLight.#VECTOR4_SIZE + 16 + 16 + RenderWebGLComponentLight.#VECTOR4_SIZE; // vec4 color, mat4 mtxShape, mat4 mtxShapeInverse, float fShadowLayer + 3 float padding
    static readonly #LIGHT_HEADER_SIZE: number = 4;

    public static get shadowTexelSize(): number {
      return 1 / RenderWebGLComponentLight.#shadowTextureSize;
    }

    public static get shadowTextureSize(): number {
      return RenderWebGLComponentLight.#shadowTextureSize;
    }

    public static get shadowTextureLayers(): number {
      return RenderWebGLComponentLight.#shadowTextureLayers;
    }

    /** Replaces the decorated method with the injector's implementation of the same name. */
    public static decorate<M extends (this: typeof ComponentLight, ...args: General) => General>(_method: M, _context: ClassMethodDecoratorContext): M {
      return Reflect.get(this, _context.name);
    }

    /**
     * Initialize the light uniform buffer.
     */
    public static initialize(): void {
      const MAX_LIGHTS_DIRECTIONAL: number = 15;
      const MAX_LIGHTS_POINT: number = 100;
      const MAX_LIGHTS_SPOT: number = 100;

      RenderWebGLComponentLight.#shadowTextureSize = -1;

      let lightsBlockSize: number = (RenderWebGLComponentLight.#LIGHT_HEADER_SIZE + RenderWebGLComponentLight.#VECTOR4_SIZE + (MAX_LIGHTS_DIRECTIONAL + MAX_LIGHTS_POINT + MAX_LIGHTS_SPOT) * RenderWebGLComponentLight.#LIGHT_STRUCT_SIZE) * 4;
      lightsBlockSize = Math.ceil(lightsBlockSize / 16) * 16; // std140 alignment

      RenderWebGLComponentLight.#dataLights = new Float32Array(new ArrayBuffer(lightsBlockSize));

      RenderWebGLComponentLight.#dataLightsHeader = new Uint32Array(RenderWebGLComponentLight.#dataLights.buffer, 0, RenderWebGLComponentLight.#LIGHT_HEADER_SIZE);
      RenderWebGLComponentLight.#dataLightsAmbient = new Float32Array(RenderWebGLComponentLight.#dataLights.buffer, RenderWebGLComponentLight.#dataLightsHeader.byteOffset + RenderWebGLComponentLight.#dataLightsHeader.byteLength, RenderWebGLComponentLight.#VECTOR4_SIZE); // ambient light color
      RenderWebGLComponentLight.#dataLightsDirectional = new Float32Array(RenderWebGLComponentLight.#dataLights.buffer, RenderWebGLComponentLight.#dataLightsAmbient.byteOffset + RenderWebGLComponentLight.#dataLightsAmbient.byteLength, MAX_LIGHTS_DIRECTIONAL * RenderWebGLComponentLight.#LIGHT_STRUCT_SIZE);
      RenderWebGLComponentLight.#dataLightsPoint = new Float32Array(RenderWebGLComponentLight.#dataLights.buffer, RenderWebGLComponentLight.#dataLightsDirectional.byteOffset + RenderWebGLComponentLight.#dataLightsDirectional.byteLength, MAX_LIGHTS_POINT * RenderWebGLComponentLight.#LIGHT_STRUCT_SIZE);
      RenderWebGLComponentLight.#dataLightsSpot = new Float32Array(RenderWebGLComponentLight.#dataLights.buffer, RenderWebGLComponentLight.#dataLightsPoint.byteOffset + RenderWebGLComponentLight.#dataLightsPoint.byteLength, MAX_LIGHTS_SPOT * RenderWebGLComponentLight.#LIGHT_STRUCT_SIZE);

      const crc3: WebGL2RenderingContext = RenderWebGL.getRenderingContext();
      RenderWebGLComponentLight.#bufferLights = RenderWebGL.assert(crc3.createBuffer());

      crc3.bindBuffer(WebGL2RenderingContext.UNIFORM_BUFFER, RenderWebGLComponentLight.#bufferLights);
      crc3.bufferData(WebGL2RenderingContext.UNIFORM_BUFFER, RenderWebGLComponentLight.#dataLights.byteLength, WebGL2RenderingContext.DYNAMIC_DRAW);
      crc3.bindBufferBase(WebGL2RenderingContext.UNIFORM_BUFFER, UNIFORM_BLOCK.LIGHTS.BINDING, RenderWebGLComponentLight.#bufferLights);

      RenderWebGLComponentLight.createShadowBuffer();
      RenderWebGLComponentLight.createShadowTexture();

      RenderWebGLComponentLight.setShadowTextureSize(ProjectSettings.get("rendering/shadows/shadowTextureSize"));
      RenderWebGLComponentLight.setShadowFilterQuality(ProjectSettings.get("rendering/shadows/shadowFilterQuality"));
    }

    /**
     * Configure the width and height the shadow texture array.
     */
    public static setShadowTextureSize(_size: number): void {
      if (_size == RenderWebGLComponentLight.#shadowTextureSize)
        return;

      if (_size == null || _size <= 0)
        throw new Error("Invalid shadow texture size");

      RenderWebGLComponentLight.#shadowTextureSize = _size;
      RenderWebGLComponentLight.createShadowTexture();
      RenderWebGLComponentLight.#dataShadowHeader.setFloat32(0, RenderWebGLComponentLight.shadowTexelSize, true);
    }

    public static setShadowFilterQuality(_quality: SHADOW_FILTER_QUALITY): void {
      if (_quality == RenderWebGLComponentLight.#shadowFilterQuality)
        return;

      RenderWebGLComponentLight.#shadowFilterQuality = _quality;

      switch (_quality) {
        case SHADOW_FILTER_QUALITY.OFF:
          RenderWebGLComponentLight.#shadowFilterSampleCount = 0;
          RenderWebGLComponentLight.#shadowFilterRadius = 1.0;
          break;
        case SHADOW_FILTER_QUALITY.MIN:
          RenderWebGLComponentLight.#shadowFilterSampleCount = 1;
          RenderWebGLComponentLight.#shadowFilterRadius = 1.5;
          break;
        case SHADOW_FILTER_QUALITY.LOW:
          RenderWebGLComponentLight.#shadowFilterSampleCount = 4;
          RenderWebGLComponentLight.#shadowFilterRadius = 2.0;
          break;
        case SHADOW_FILTER_QUALITY.MEDIUM:
          RenderWebGLComponentLight.#shadowFilterSampleCount = 8;
          RenderWebGLComponentLight.#shadowFilterRadius = 2.0;
          break;
        case SHADOW_FILTER_QUALITY.HIGH:
          RenderWebGLComponentLight.#shadowFilterSampleCount = 16;
          RenderWebGLComponentLight.#shadowFilterRadius = 3.0;
          break;
        case SHADOW_FILTER_QUALITY.MAX:
          RenderWebGLComponentLight.#shadowFilterSampleCount = 32;
          RenderWebGLComponentLight.#shadowFilterRadius = 4.0;
          break;
      }

      this.getVogelDisk(RenderWebGLComponentLight.#dataShadowKernel, RenderWebGLComponentLight.#shadowFilterSampleCount);
      RenderWebGLComponentLight.#dataShadowHeader.setUint32(4, RenderWebGLComponentLight.#shadowFilterSampleCount, true);
    }

    public static processLights(_lights: MapLightTypeToLightList): void {
      const cmpLightsAmbient: RecycableArray<ComponentLight> = _lights.get(LightAmbient);
      RenderWebGLComponentLight.prepareAmbient(cmpLightsAmbient);

      const cmpLightsDirectional: RecycableArray<ComponentLight> = _lights.get(LightDirectional);
      const cmpLightsPoint: RecycableArray<ComponentLight> = _lights.get(LightPoint);
      const cmpLightsSpot: RecycableArray<ComponentLight> = _lights.get(LightSpot);

      const nDirectional: number = cmpLightsDirectional?.length ?? 0;
      const nPoint: number = cmpLightsPoint?.length ?? 0;
      const nSpot: number = cmpLightsSpot?.length ?? 0;

      RenderWebGLComponentLight.#dataLightsHeader[0] = nDirectional;
      RenderWebGLComponentLight.#dataLightsHeader[1] = nPoint;
      RenderWebGLComponentLight.#dataLightsHeader[2] = nSpot;

      RenderWebGLComponentLight.#shadowLightsDirectional.recycle();
      RenderWebGLComponentLight.#shadowLightsPoint.recycle();
      RenderWebGLComponentLight.#shadowLightsSpot.recycle();

      let nShadows: number = 0;
      nShadows = RenderWebGLComponentLight.prepareLights(cmpLightsDirectional, RenderWebGLComponentLight.#dataLightsDirectional, RenderWebGLComponentLight.#shadowLightsDirectional, nShadows);
      nShadows = RenderWebGLComponentLight.prepareLights(cmpLightsSpot, RenderWebGLComponentLight.#dataLightsSpot, RenderWebGLComponentLight.#shadowLightsSpot, nShadows);
      nShadows = RenderWebGLComponentLight.prepareLights(cmpLightsPoint, RenderWebGLComponentLight.#dataLightsPoint, RenderWebGLComponentLight.#shadowLightsPoint, nShadows);

      RenderWebGLComponentLight.bindLightBuffer();
      RenderWebGLComponentLight.uploadLightHeader();
      RenderWebGLComponentLight.uploadLights(RenderWebGLComponentLight.#dataLightsDirectional, nDirectional);
      RenderWebGLComponentLight.uploadLights(RenderWebGLComponentLight.#dataLightsPoint, nPoint);
      RenderWebGLComponentLight.uploadLights(RenderWebGLComponentLight.#dataLightsSpot, nSpot);

      RenderWebGLComponentLight.bindShadowBuffer();
      RenderWebGLComponentLight.uploadShadowHeader();
      RenderWebGLComponentLight.uploadShadowParameters(0, nShadows); // TODO: Maybe only spot and point light parameters need to be updated here, as directional shadow parameters are adjusted in the shadow rendering pass based on the shadow casters bounding volumes
    }

    public static processShadowsDirectional(_nodes: Iterable<Node>, _cmpCamera: ComponentCamera): void {
      const crc3: WebGL2RenderingContext = RenderWebGL.getRenderingContext();
      crc3.bindFramebuffer(WebGL2RenderingContext.FRAMEBUFFER, RenderWebGLComponentLight.fboShadowMap);
      crc3.viewport(0, 0, RenderWebGLComponentLight.#shadowTextureSize, RenderWebGLComponentLight.#shadowTextureSize);

      for (const cmpLight of RenderWebGLComponentLight.#shadowLightsDirectional) {
        const light: LightDirectional = <LightDirectional>cmpLight.light;

        // directional shadow code adjusted from godot
        let maxDistance: number = _cmpCamera.projection == PROJECTION.CENTRAL ?
          Math.min(_cmpCamera.far, Math.max(light.shadowMaxDistance, 0)) : // max distance only for perspective cameras
          _cmpCamera.far;

        maxDistance = Math.max(maxDistance, _cmpCamera.near + 1e-3);

        let minDistance: number = Math.min(_cmpCamera.near, maxDistance);

        const mtxProjection: Matrix4x4 = Recycler.get(Matrix4x4);

        switch (_cmpCamera.projection) {
          case PROJECTION.CENTRAL:
            Matrix4x4.PROJECTION_CENTRAL(_cmpCamera.aspectRatio, _cmpCamera.fieldOfView, minDistance, maxDistance, _cmpCamera.direction, mtxProjection);
            break;
          case PROJECTION.ORTHOGRAPHIC:
            Matrix4x4.PROJECTION_ORTHOGRAPHIC(_cmpCamera.left, _cmpCamera.right, _cmpCamera.bottom, _cmpCamera.top, minDistance, maxDistance, mtxProjection);
            break;
        }

        Matrix4x4.FRUSTUM_CORNERS(mtxProjection.invert(), _cmpCamera.mtxWorld, frustumCorners);

        const center: Vector3 = Recycler.get(Vector3);
        for (const corner of frustumCorners)
          center.add(corner);
        center.scale(1 / frustumCorners.length);

        let radius: number = 0;
        for (const corner of frustumCorners)
          radius = Math.max(radius, center.getDistance(corner));

        radius *= RenderWebGLComponentLight.#shadowTextureSize / (RenderWebGLComponentLight.#shadowTextureSize - 2); // add a texel by each side

        const xAxis: Vector3 = cmpLight.mtxWorld.getRight();
        const yAxis: Vector3 = cmpLight.mtxWorld.getUp();
        const zAxis: Vector3 = cmpLight.mtxWorld.getForward();

        const xCenter: number = Vector3.DOT(xAxis, center);
        const yCenter: number = Vector3.DOT(yAxis, center);
        const zCenter: number = Vector3.DOT(zAxis, center);

        const unit: number = radius * 4 / RenderWebGLComponentLight.#shadowTextureSize;
        const xMin: number = Calc.snap(xCenter - radius, unit);
        const xMax: number = Calc.snap(xCenter + radius, unit);
        const yMin: number = Calc.snap(yCenter - radius, unit);
        const yMax: number = Calc.snap(yCenter + radius, unit);

        const zMin: number = zCenter - radius - light.shadowPancakeOffset;
        const zMax: number = zCenter + radius;

        const halfX: number = (xMax - xMin) * 0.5;
        const halfY: number = (yMax - yMin) * 0.5;
        const depthRange: number = zMax - zMin;

        Matrix4x4.PROJECTION_ORTHOGRAPHIC(-halfX, halfX, -halfY, halfY, 0, depthRange, mtxProjection);
        const mtxView: Matrix4x4 = cmpLight.mtxWorld.clone;

        const translation: Vector3 = mtxView.translation.set(0, 0, 0);
        translation.add(Vector3.SCALE(xAxis, xMin + halfX, xAxis));
        translation.add(Vector3.SCALE(yAxis, yMin + halfY, yAxis));
        translation.add(Vector3.SCALE(zAxis, zMin, zAxis)); // use zMin as FUDGE directional lights shine in positive z direction
        mtxView.translation = translation;
        mtxView.invert();

        // adjust shadow parameters that are camera dependant
        const iShadowParameter: number = (<General>cmpLight)[SHADOW_INDEX] * RenderWebGLComponentLight.#SHADOW_STRUCT_SIZE;

        const shadowFilterScale: number = light.shadowBlur * RenderWebGLComponentLight.#shadowFilterRadius;
        const depthRangeFactor: number = 0.01; // magic scalar from godot
        const biasScale: number = depthRange * depthRangeFactor * shadowFilterScale;
        RenderWebGLComponentLight.#dataShadowParameters[iShadowParameter + 0] = light.shadowBias * biasScale;

        const shadowTexelSizeWorld: number = radius * 2 / RenderWebGLComponentLight.#shadowTextureSize;
        RenderWebGLComponentLight.#dataShadowParameters[iShadowParameter + 1] = light.shadowNormalBias * shadowTexelSizeWorld;
        RenderWebGLComponentLight.#dataShadowParameters[iShadowParameter + 3] = maxDistance;
        RenderWebGLComponentLight.#dataShadowParameters[iShadowParameter + 4] = Calc.clamp(light.shadowFadeDistance, 0, maxDistance - 1e-4); // smoothstep results in shader are undefined if fadeDistance ≥ maxDistance

        RenderWebGLComponentLight.processShadows(_nodes, cmpLight, mtxView, mtxProjection, (<General>cmpLight)[SHADOW_INDEX]);

        Recycler.store(mtxView);
        Recycler.store(mtxProjection);
        Recycler.store(center);
        Recycler.store(xAxis);
        Recycler.store(yAxis);
        Recycler.store(zAxis);
      }

      const rectViewport: Rectangle = Render.getViewportRectangle();
      crc3.viewport(rectViewport.x, rectViewport.y, rectViewport.width, rectViewport.height);

      RenderWebGLComponentLight.bindShadowBuffer();
      RenderWebGLComponentLight.uploadShadowMatrices(0, RenderWebGLComponentLight.#shadowLightsDirectional.length);
      RenderWebGLComponentLight.uploadShadowParameters(0, RenderWebGLComponentLight.#shadowLightsDirectional.length);
    }

    public static processShadowsSpot(_nodes: Iterable<Node>): void {
      const crc3: WebGL2RenderingContext = RenderWebGL.getRenderingContext();
      crc3.bindFramebuffer(WebGL2RenderingContext.FRAMEBUFFER, RenderWebGLComponentLight.fboShadowMap);
      crc3.viewport(0, 0, RenderWebGLComponentLight.#shadowTextureSize, RenderWebGLComponentLight.#shadowTextureSize);

      const mtxView: Matrix4x4 = Recycler.get(Matrix4x4);
      const mtxProjection: Matrix4x4 = Recycler.get(Matrix4x4);

      for (const cmpLight of RenderWebGLComponentLight.#shadowLightsSpot) {
        Matrix4x4.INVERSE(cmpLight.mtxWorld, mtxView);

        const scaling: Vector3 = cmpLight.mtxWorld.scaling;
        const spreadX: number = Math.abs(scaling.x);
        const spreadY: number = Math.abs(scaling.y);
        const range: number = Math.abs(scaling.z);

        const EPSILON: number = 0.001;
        const aspect: number = spreadX / Math.max(spreadY, EPSILON);
        const fovVerticalInDegrees: number = 2 * Math.atan(spreadY / Math.max(range, EPSILON)) * Calc.rad2deg;
        const near: number = Math.min(Math.max(0.001, range * 0.001), Math.max(range - EPSILON, EPSILON));
        const far: number = Math.max(range, near + EPSILON);

        Matrix4x4.PROJECTION_CENTRAL(aspect, fovVerticalInDegrees, near, far, FIELD_OF_VIEW.VERTICAL, mtxProjection);

        RenderWebGLComponentLight.processShadows(_nodes, cmpLight, mtxView, mtxProjection, (<General>cmpLight)[SHADOW_INDEX]);
      }

      Recycler.store(mtxView);
      Recycler.store(mtxProjection);

      const rectViewport: Rectangle = Render.getViewportRectangle();
      crc3.viewport(rectViewport.x, rectViewport.y, rectViewport.width, rectViewport.height);

      RenderWebGLComponentLight.bindShadowBuffer();
      RenderWebGLComponentLight.uploadShadowMatrices(RenderWebGLComponentLight.#shadowLightsDirectional.length, RenderWebGLComponentLight.#shadowLightsSpot.length);
    }

    public static processShadowsPoint(_nodes: Iterable<Node>): void {
      const crc3: WebGL2RenderingContext = RenderWebGL.getRenderingContext();
      crc3.bindFramebuffer(WebGL2RenderingContext.FRAMEBUFFER, RenderWebGLComponentLight.fboShadowMap);
      crc3.viewport(0, 0, RenderWebGLComponentLight.#shadowTextureSize, RenderWebGLComponentLight.#shadowTextureSize);

      const mtxView: Matrix4x4 = Recycler.get(Matrix4x4);
      const mtxProjection: Matrix4x4 = Recycler.get(Matrix4x4);

      for (const cmpLight of RenderWebGLComponentLight.#shadowLightsPoint) {
        const pointScaling: Vector3 = cmpLight.mtxWorld.scaling;
        const rangePoint: number = Math.max(Math.abs(pointScaling.x), Math.abs(pointScaling.y), Math.abs(pointScaling.z));
        const epsilonPoint: number = 0.001;
        const nearPoint: number = Math.min(Math.max(0.001, rangePoint * 0.001), Math.max(rangePoint - epsilonPoint, epsilonPoint));
        const farPoint: number = Math.max(rangePoint, nearPoint + epsilonPoint);

        Matrix4x4.PROJECTION_CENTRAL(1, 90, nearPoint, farPoint, FIELD_OF_VIEW.VERTICAL, mtxProjection);

        const iShadowBase: number = (<General>cmpLight)[SHADOW_INDEX];
        for (let iFace: number = 0; iFace < 6; iFace++) {
          const iShadow: number = iShadowBase + iFace;
          Matrix4x4.LOOK_IN(directions[iFace], ups[iFace], false, cmpLight.mtxWorld.translation, undefined, mtxView);
          Matrix4x4.INVERSE(mtxView, mtxView);
          RenderWebGLComponentLight.processShadows(_nodes, cmpLight, mtxView, mtxProjection, iShadow);
        }
      }

      Recycler.store(mtxView);
      Recycler.store(mtxProjection);

      const rectViewport: Rectangle = Render.getViewportRectangle();
      crc3.viewport(rectViewport.x, rectViewport.y, rectViewport.width, rectViewport.height);

      RenderWebGLComponentLight.bindShadowBuffer();
      RenderWebGLComponentLight.uploadShadowMatrices(RenderWebGLComponentLight.#shadowLightsDirectional.length + RenderWebGLComponentLight.#shadowLightsSpot.length, RenderWebGLComponentLight.#shadowLightsPoint.length * RenderWebGLComponentLight.getLayerCount(LightPoint));
    }

    private static prepareAmbient(_cmpLights: RecycableArray<ComponentLight>): void {
      const clrOut: Color = Recycler.get(Color).set(0, 0, 0, 0);

      if (_cmpLights?.length > 0) {
        const clrCurrent: Color = Recycler.get(Color);
        for (let cmpLight of _cmpLights)
          Color.SUM(clrOut, Color.SCALE(cmpLight.light.color, cmpLight.light.intensity, clrCurrent), clrOut);
        Recycler.store(clrCurrent);
      }

      clrOut.toArray(RenderWebGLComponentLight.#dataLightsAmbient);

      Recycler.store(clrOut);
    }

    private static prepareLights(_cmpLights: RecycableArray<ComponentLight>, _data: Float32Array, _shadowLights: RecycableArray<ComponentLight>, _nShadows: number): number {
      if (!_cmpLights)
        return _nShadows;

      const clrOut: Color = Recycler.get(Color);
      const mtxOut: Matrix4x4 = Recycler.get(Matrix4x4);

      let iLight: number = 0;

      for (let cmpLight of _cmpLights) {
        const light: Light = cmpLight.light;
        const isDirectional: boolean = light instanceof LightDirectional;

        Color.SCALE(light.color, light.intensity, clrOut).toArray(_data, iLight);

        mtxOut.copy(cmpLight.mtxWorld);
        if (isDirectional)
          mtxOut.translation = mtxOut.translation.set(0, 0, 0);
        mtxOut.toArray(_data, iLight + 4);

        if (!isDirectional)
          Matrix4x4.INVERSE(mtxOut, mtxOut).toArray(_data, iLight + 20);

        if (light instanceof LightShadowCasting && light.shadowEnabled) {
          const nShadowLayersRequired: number = RenderWebGLComponentLight.getLayerCount(light.getType());
          if (_nShadows + nShadowLayersRequired > RenderWebGLComponentLight.#shadowTextureLayers) {
            _data[iLight + 36] = (<General>cmpLight)[SHADOW_INDEX] = -1;
            continue;
          }

          _shadowLights.push(cmpLight); // collect shadow casting lights for shadow rendering pass

          const iShadowParameter: number = _nShadows * RenderWebGLComponentLight.#SHADOW_STRUCT_SIZE;
          RenderWebGLComponentLight.#dataShadowParameters[iShadowParameter + 0] = light.shadowBias;
          RenderWebGLComponentLight.#dataShadowParameters[iShadowParameter + 1] = light.shadowNormalBias * RenderWebGLComponentLight.shadowTexelSize; // TODO: inspect this scaling
          RenderWebGLComponentLight.#dataShadowParameters[iShadowParameter + 2] = light.shadowBlur * RenderWebGLComponentLight.#shadowFilterRadius;

          _data[iLight + 36] = (<General>cmpLight)[SHADOW_INDEX] = _nShadows;

          _nShadows += nShadowLayersRequired;
        } else {
          _data[iLight + 36] = (<General>cmpLight)[SHADOW_INDEX] = -1;
        }

        iLight += 40;
      }

      Recycler.store(clrOut);
      Recycler.store(mtxOut);

      return _nShadows;
    }

    private static processShadows(_nodes: Iterable<Node>, _cmpLight: ComponentLight, _mtxView: Matrix4x4, _mtxProjection: Matrix4x4, _iShadow: number): void {
      const mtxViewProjection: Matrix4x4 = Matrix4x4.PRODUCT(_mtxProjection, _mtxView);
      RenderWebGLComponentCamera.updateViewBuffer(_mtxView, _mtxProjection, mtxViewProjection, _cmpLight.mtxWorld.translation);

      const mtxShadow: Matrix4x4 = Matrix4x4.PRODUCT(mtxTextureSpaceConversion, mtxViewProjection);
      mtxShadow.toArray(RenderWebGLComponentLight.#dataShadowMatrices, _iShadow * 16);

      Recycler.store(mtxViewProjection);
      Recycler.store(mtxShadow);

      const crc3: WebGL2RenderingContext = RenderWebGL.getRenderingContext();
      crc3.framebufferTextureLayer(WebGL2RenderingContext.FRAMEBUFFER, WebGL2RenderingContext.DEPTH_ATTACHMENT, RenderWebGLComponentLight.texShadowMap, 0, _iShadow);
      crc3.clear(WebGL2RenderingContext.DEPTH_BUFFER_BIT);

      let shadowMaterial: Material;
      let shadowMaterialSkin: Material;

      const usePancake: boolean = _cmpLight.light instanceof LightDirectional;
      if (usePancake) {
        shadowMaterial = this.getShadowMaterial(ShaderLitShadowPancake);
        shadowMaterialSkin = this.getShadowMaterial(ShaderLitShadowPancakeSkin);
      } else {
        shadowMaterial = this.getShadowMaterial(ShaderLit);
        shadowMaterialSkin = this.getShadowMaterial(ShaderLitSkin);
      }

      for (let node of _nodes) {
        const cmpMesh: ComponentMesh = node.getComponent(ComponentMesh);
        const material: Material = cmpMesh?.skeleton?.active ? shadowMaterialSkin : shadowMaterial;
        RenderWebGL.drawNode(node, null, material);
      }
    }

    private static bindLightBuffer(): void {
      const crc3: WebGL2RenderingContext = RenderWebGL.getRenderingContext();
      crc3.bindBuffer(WebGL2RenderingContext.UNIFORM_BUFFER, RenderWebGLComponentLight.#bufferLights);
    }

    private static uploadLightHeader(): void {
      const crc3: WebGL2RenderingContext = RenderWebGL.getRenderingContext();
      crc3.bufferSubData(WebGL2RenderingContext.UNIFORM_BUFFER, 0, RenderWebGLComponentLight.#dataLights, 0, RenderWebGLComponentLight.#dataLightsHeader.length + RenderWebGLComponentLight.#dataLightsAmbient.length); // header + ambient color
    }

    private static uploadLights(_data: Float32Array, _length: number): void {
      const crc3: WebGL2RenderingContext = RenderWebGL.getRenderingContext();
      crc3.bufferSubData(WebGL2RenderingContext.UNIFORM_BUFFER, _data.byteOffset, _data, 0, _length * RenderWebGLComponentLight.#LIGHT_STRUCT_SIZE);
    }

    private static bindShadowBuffer(): void {
      const crc3: WebGL2RenderingContext = RenderWebGL.getRenderingContext();
      crc3.bindBuffer(WebGL2RenderingContext.UNIFORM_BUFFER, RenderWebGLComponentLight.#bufferShadows);
    }

    private static uploadShadowHeader(): void {
      const crc3: WebGL2RenderingContext = RenderWebGL.getRenderingContext();
      crc3.bufferSubData(WebGL2RenderingContext.UNIFORM_BUFFER, 0, RenderWebGLComponentLight.#dataShadowHeader);
      crc3.bufferSubData(WebGL2RenderingContext.UNIFORM_BUFFER, RenderWebGLComponentLight.#dataShadowKernel.byteOffset, RenderWebGLComponentLight.#dataShadowKernel);
    }

    private static uploadShadowMatrices(_offset: number, _length: number): void {
      const crc3: WebGL2RenderingContext = RenderWebGL.getRenderingContext();
      crc3.bufferSubData(WebGL2RenderingContext.UNIFORM_BUFFER, RenderWebGLComponentLight.#dataShadowMatrices.byteOffset + _offset * RenderWebGLComponentLight.#MATRIX4_SIZE * RenderWebGLComponentLight.#dataShadowMatrices.BYTES_PER_ELEMENT, RenderWebGLComponentLight.#dataShadowMatrices, _offset * RenderWebGLComponentLight.#MATRIX4_SIZE, _length * RenderWebGLComponentLight.#MATRIX4_SIZE);
    }

    private static uploadShadowParameters(_offset: number, _length: number): void {
      const crc3: WebGL2RenderingContext = RenderWebGL.getRenderingContext();
      crc3.bufferSubData(WebGL2RenderingContext.UNIFORM_BUFFER, RenderWebGLComponentLight.#dataShadowParameters.byteOffset + _offset * RenderWebGLComponentLight.#SHADOW_STRUCT_SIZE * RenderWebGLComponentLight.#dataShadowParameters.BYTES_PER_ELEMENT, RenderWebGLComponentLight.#dataShadowParameters, _offset * RenderWebGLComponentLight.#SHADOW_STRUCT_SIZE, _length * RenderWebGLComponentLight.#SHADOW_STRUCT_SIZE);
    }

    private static createShadowBuffer(): void {
      let shadowsBlockSize: number = (RenderWebGLComponentLight.#SHADOW_HEADER_SIZE + RenderWebGLComponentLight.#MAX_SHADOW_FILTER_SAMPLE_COUNT * RenderWebGLComponentLight.#VECTOR4_SIZE + RenderWebGLComponentLight.#shadowTextureLayers * RenderWebGLComponentLight.#MATRIX4_SIZE + RenderWebGLComponentLight.#shadowTextureLayers * RenderWebGLComponentLight.#SHADOW_STRUCT_SIZE) * 4;
      shadowsBlockSize = Math.ceil(shadowsBlockSize / 16) * 16; // std140 alignment

      RenderWebGLComponentLight.#dataShadows = new Float32Array(new ArrayBuffer(shadowsBlockSize));
      RenderWebGLComponentLight.#dataShadowHeader = new DataView(RenderWebGLComponentLight.#dataShadows.buffer, 0, RenderWebGLComponentLight.#SHADOW_HEADER_SIZE * 4);
      RenderWebGLComponentLight.#dataShadowKernel = new Float32Array(RenderWebGLComponentLight.#dataShadows.buffer, RenderWebGLComponentLight.#dataShadowHeader.byteOffset + RenderWebGLComponentLight.#dataShadowHeader.byteLength, RenderWebGLComponentLight.#MAX_SHADOW_FILTER_SAMPLE_COUNT * RenderWebGLComponentLight.#VECTOR4_SIZE);
      RenderWebGLComponentLight.#dataShadowMatrices = new Float32Array(RenderWebGLComponentLight.#dataShadows.buffer, RenderWebGLComponentLight.#dataShadowKernel.byteOffset + RenderWebGLComponentLight.#dataShadowKernel.byteLength, RenderWebGLComponentLight.#shadowTextureLayers * RenderWebGLComponentLight.#MATRIX4_SIZE);
      RenderWebGLComponentLight.#dataShadowParameters = new Float32Array(RenderWebGLComponentLight.#dataShadows.buffer, RenderWebGLComponentLight.#dataShadowMatrices.byteOffset + RenderWebGLComponentLight.#dataShadowMatrices.byteLength, RenderWebGLComponentLight.#shadowTextureLayers * RenderWebGLComponentLight.#SHADOW_STRUCT_SIZE);

      const crc3: WebGL2RenderingContext = RenderWebGL.getRenderingContext();

      if (RenderWebGLComponentLight.#bufferShadows)
        crc3.deleteBuffer(RenderWebGLComponentLight.#bufferShadows);

      RenderWebGLComponentLight.#bufferShadows = RenderWebGL.assert(crc3.createBuffer());
      crc3.bindBuffer(WebGL2RenderingContext.UNIFORM_BUFFER, RenderWebGLComponentLight.#bufferShadows);
      crc3.bufferData(WebGL2RenderingContext.UNIFORM_BUFFER, shadowsBlockSize, WebGL2RenderingContext.DYNAMIC_DRAW);
      crc3.bindBufferBase(WebGL2RenderingContext.UNIFORM_BUFFER, UNIFORM_BLOCK.SHADOWS.BINDING, RenderWebGLComponentLight.#bufferShadows);
    }

    private static createShadowTexture(): void {
      const crc3: WebGL2RenderingContext = RenderWebGL.getRenderingContext();

      if (RenderWebGLComponentLight.texShadowMap)
        crc3.deleteTexture(RenderWebGLComponentLight.texShadowMap);

      RenderWebGLComponentLight.texShadowMap = RenderWebGL.assert(crc3.createTexture());
      crc3.bindTexture(WebGL2RenderingContext.TEXTURE_2D_ARRAY, RenderWebGLComponentLight.texShadowMap);
      crc3.texStorage3D(WebGL2RenderingContext.TEXTURE_2D_ARRAY, 1, WebGL2RenderingContext.DEPTH_COMPONENT24, RenderWebGLComponentLight.#shadowTextureSize, RenderWebGLComponentLight.#shadowTextureSize, RenderWebGLComponentLight.#shadowTextureLayers);
      crc3.texParameteri(WebGL2RenderingContext.TEXTURE_2D_ARRAY, WebGL2RenderingContext.TEXTURE_COMPARE_MODE, WebGL2RenderingContext.COMPARE_REF_TO_TEXTURE);
      crc3.texParameteri(WebGL2RenderingContext.TEXTURE_2D_ARRAY, WebGL2RenderingContext.TEXTURE_MIN_FILTER, WebGL2RenderingContext.LINEAR);
      crc3.texParameteri(WebGL2RenderingContext.TEXTURE_2D_ARRAY, WebGL2RenderingContext.TEXTURE_MAG_FILTER, WebGL2RenderingContext.LINEAR);
      crc3.texParameteri(WebGL2RenderingContext.TEXTURE_2D_ARRAY, WebGL2RenderingContext.TEXTURE_WRAP_S, WebGL2RenderingContext.CLAMP_TO_EDGE);
      crc3.texParameteri(WebGL2RenderingContext.TEXTURE_2D_ARRAY, WebGL2RenderingContext.TEXTURE_WRAP_T, WebGL2RenderingContext.CLAMP_TO_EDGE);

      if (RenderWebGLComponentLight.fboShadowMap)
        crc3.deleteFramebuffer(RenderWebGLComponentLight.fboShadowMap);

      RenderWebGLComponentLight.fboShadowMap = RenderWebGL.assert(crc3.createFramebuffer());
      crc3.bindFramebuffer(WebGL2RenderingContext.FRAMEBUFFER, RenderWebGLComponentLight.fboShadowMap);
      crc3.framebufferTextureLayer(WebGL2RenderingContext.FRAMEBUFFER, WebGL2RenderingContext.DEPTH_ATTACHMENT, RenderWebGLComponentLight.texShadowMap, 0, 0);
      crc3.bindFramebuffer(WebGL2RenderingContext.FRAMEBUFFER, null);
    }

    private static getVogelDisk(_kernel: { [index: number]: number }, _sampleCount: number): void {
      const goldenAngle: number = 2.4;

      for (let i: number = 0; i < _sampleCount; i++) {
        const r: number = Math.sqrt(i + 0.5) / Math.sqrt(_sampleCount);
        const theta: number = i * goldenAngle;

        _kernel[i * 4] = Math.cos(theta) * r;
        _kernel[i * 4 + 1] = Math.sin(theta) * r;
      }
    }

    private static getLayerCount(_lightType: new () => Light): number {
      switch (_lightType) {
        case LightDirectional:
          return 1;
        case LightPoint:
          return 6;
        case LightSpot:
          return 1;
        default:
          return 0;
      }
    }

    private static getShadowMaterial(_shader: typeof Shader): Material {
      let material: Material = this.#shadowMaterials.get(_shader);
      if (!material) {
        material = new Material("Material" + Shader.name, _shader);
        Project.deregister(material);
        this.#shadowMaterials.set(_shader, material);
      }

      return material;
    }
  }

  ProjectSettings.addEventListener(EVENT.SETTINGS_CHANGED, hndSettingsChanged);

  function hndSettingsChanged(_event: Event): void {
    const shadowTextureSize: number = ProjectSettings.get("rendering/shadows/shadowTextureSize");
    RenderWebGLComponentLight.setShadowTextureSize(shadowTextureSize);

    const shadowFilterQuality: SHADOW_FILTER_QUALITY = ProjectSettings.get("rendering/shadows/shadowFilterQuality");
    RenderWebGLComponentLight.setShadowFilterQuality(shadowFilterQuality);
  };
}