namespace Fudge {
  import ƒ = FudgeCore;
  import ƒui = FudgeUserInterface;

  /**
   * List the scripts loaded
   * @author Jonas Plotzky, HFU, 2026
   */
  export class ViewProjectSettings extends View { // TODO: serialize the settings

    public constructor(_container: ComponentContainer, _state: ViewState) {
      super(_container, _state);

      const domElement: HTMLDivElement = ƒui.Generator.createInterfaceFromFlatMutable(ƒ.ProjectSettings);
      new ControllerDetail(ƒ.ProjectSettings, domElement, this);

      this.dom.appendChild(domElement);
    }

  }
}