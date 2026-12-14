namespace FudgeCore {
  @selectable()
  export abstract class ShaderToon extends Shader {

    public static define: string[] = [
      "PHONG",
      "TOON",
      "SHADOW"
    ];

    public static getCoat(): typeof Coat { return CoatToon; }
  }

  @selectable()
  export abstract class ShaderToonSkin extends Shader {

    public static define: string[] = [
      "PHONG",
      "TOON",
      "SKIN",
      "SHADOW"
    ];

    public static getCoat(): typeof Coat { return CoatToon; }
  }

  @selectable()
  export abstract class ShaderToonTextured extends Shader {

    public static define: string[] = [
      "PHONG",
      "TOON",
      "TEXTURE",
      "SHADOW"
    ];

    public static getCoat(): typeof Coat { return CoatToonTextured; }
  }

  export abstract class ShaderToonTexturedSkin extends Shader {

    public static define: string[] = [
      "PHONG",
      "TOON",
      "TEXTURE",
      "SKIN",
      "SHADOW"
    ];

    public static getCoat(): typeof Coat { return CoatToonTextured; }
  }
}