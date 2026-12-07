namespace FudgeCore {

  export enum BASE {
    SELF, PARENT, WORLD, NODE
  }

  /**
   * Attaches a transform-{@link Matrix4x4} to the node, moving, scaling and rotating it in space relative to its parent.
   * @authors Jirka Dell'Oro-Friedl, HFU, 2019
   */
  @editable()
  export class ComponentTransform extends Component {
    public static readonly iSubclass: number = Component.registerSubclass(ComponentTransform);

    @edit(Matrix4x4)
    public mtxLocal: Matrix4x4;

    public constructor(_mtxInit: Matrix4x4 = Matrix4x4.IDENTITY()) {
      super();
      this.mtxLocal = _mtxInit;

      this.addEventListener(EVENT.COMPONENT_ADD, this.hndComponentAdd);
      this.addEventListener(EVENT.COMPONENT_REMOVE, this.hndComponentRemove);
    }

    public override activate(_on: boolean): void {
      super.activate(_on);
      this.invalidate();
    }

    //#region Transformations respecting the hierarchy
    /**
     * recalculates this local matrix to yield the identical world matrix based on the given node.
     * Use rebase before appending the container of this component to another node while preserving its transformation in the world.
     */
    public rebase(_node: Node = null): void {
      let mtxResult: Matrix4x4 = this.mtxLocal;
      let container: Node = this.node;
      if (container)
        mtxResult = container.mtxWorld;

      if (_node)
        mtxResult = Matrix4x4.RELATIVE(mtxResult, null, _node.mtxWorldInverse);

      this.mtxLocal = mtxResult;
    }

    /**
     * Applies the given transformation relative to the selected base (SELF, PARENT, WORLD) or a particular other node (NODE)
     */
    public transform(_mtxTransform: Matrix4x4, _base: BASE = BASE.SELF, _node: Node = null): void {
      switch (_base) {
        case BASE.SELF:
          this.mtxLocal.multiply(_mtxTransform);
          break;
        case BASE.PARENT:
          this.mtxLocal.multiply(_mtxTransform, true);
          break;
        case BASE.NODE:
          if (!_node)
            throw new Error("BASE.NODE requires a node given as base");
        case BASE.WORLD:
          this.rebase(_node);
          this.mtxLocal.multiply(_mtxTransform, true);

          let node: Node = this.node;
          if (node) {
            let mtxTemp: Matrix4x4;
            if (_base == BASE.NODE) {
              // fix mtxWorld of container for subsequent rebasing 
              mtxTemp = Matrix4x4.PRODUCT(_node.mtxWorld, node.mtxLocal);
              node.mtxWorld.copy(mtxTemp);
              Recycler.store(mtxTemp);
            }

            let parent: Node = node.getParent();
            if (parent) {
              // fix mtxLocal for current parent
              this.rebase(node.getParent());
              mtxTemp = Matrix4x4.PRODUCT(node.getParent().mtxWorld, node.mtxLocal);
              node.mtxWorld.copy(mtxTemp);
              Recycler.store(mtxTemp);
            }
          }
          break;
      }
    }
    //#endregion

    public override mutate(_mutator: Mutator, _dispatchMutate: boolean = true): void {
      // inline sync mutate for animation performance
      if (_mutator.active != undefined)
        this.activate(_mutator.active);
      if (_mutator.mtxLocal != undefined)
        this.mtxLocal.mutate(_mutator.mtxLocal);
      if (_dispatchMutate)
        this.dispatchEvent(new CustomEvent(EVENT.MUTATE, { bubbles: true, detail: { mutator: _mutator } }));
    }

    private hndComponentAdd = (): void => {
      this.node.addEventListener(EVENT.CHILD_APPEND, this.invalidate);
      this.node.addEventListener(EVENT.CHILD_REMOVE, this.invalidate);
      this.invalidate();
    };

    private hndComponentRemove = (): void => {
      this.node.removeEventListener(EVENT.CHILD_APPEND, this.invalidate);
      this.node.removeEventListener(EVENT.CHILD_REMOVE, this.invalidate);
      this.invalidate();
    };

    private invalidate = (): void => {
      this.mtxLocal.dirty = true;
      if (this.node)
        this.node.transformDirty = true;
    };
  }
}
