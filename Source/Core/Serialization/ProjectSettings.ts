namespace FudgeCore {

  /** Keys for settings registered by FUDGE. */
  export enum PROJECT_SETTING {
    /** The project name. */
    PROJECT_NAME = "project/name",

    /** The graph loaded when the project starts. */
    PROJECT_MAIN_GRAPH = "project/mainGraph",

    /** Resolution of shadow textures. */
    SHADOW_TEXTURE_SIZE = "rendering/shadows/shadowTextureSize",

    /** Filtering quality used for shadows. */
    SHADOW_FILTER_QUALITY = "rendering/shadows/shadowFilterQuality"
  }

  export enum SHADOW_FILTER_QUALITY {
    OFF = "off",
    MIN = "min",
    LOW = "low",
    MEDIUM = "medium",
    HIGH = "high",
    MAX = "max"
  }

  // default settings
  ProjectSettings.define(PROJECT_SETTING.PROJECT_NAME, "", String);
  ProjectSettings.define(PROJECT_SETTING.PROJECT_MAIN_GRAPH, null, Graph);

  ProjectSettings.define(PROJECT_SETTING.SHADOW_TEXTURE_SIZE, 2048, Number);
  ProjectSettings.define(PROJECT_SETTING.SHADOW_FILTER_QUALITY, SHADOW_FILTER_QUALITY.LOW, SHADOW_FILTER_QUALITY);
}