"use strict";
var __esDecorate = (this && this.__esDecorate) || function (ctor, descriptorIn, decorators, contextIn, initializers, extraInitializers) {
    function accept(f) { if (f !== void 0 && typeof f !== "function") throw new TypeError("Function expected"); return f; }
    var kind = contextIn.kind, key = kind === "getter" ? "get" : kind === "setter" ? "set" : "value";
    var target = !descriptorIn && ctor ? contextIn["static"] ? ctor : ctor.prototype : null;
    var descriptor = descriptorIn || (target ? Object.getOwnPropertyDescriptor(target, contextIn.name) : {});
    var _, done = false;
    for (var i = decorators.length - 1; i >= 0; i--) {
        var context = {};
        for (var p in contextIn) context[p] = p === "access" ? {} : contextIn[p];
        for (var p in contextIn.access) context.access[p] = contextIn.access[p];
        context.addInitializer = function (f) { if (done) throw new TypeError("Cannot add initializers after decoration has completed"); extraInitializers.push(accept(f || null)); };
        var result = (0, decorators[i])(kind === "accessor" ? { get: descriptor.get, set: descriptor.set } : descriptor[key], context);
        if (kind === "accessor") {
            if (result === void 0) continue;
            if (result === null || typeof result !== "object") throw new TypeError("Object expected");
            if (_ = accept(result.get)) descriptor.get = _;
            if (_ = accept(result.set)) descriptor.set = _;
            if (_ = accept(result.init)) initializers.unshift(_);
        }
        else if (_ = accept(result)) {
            if (kind === "field") initializers.unshift(_);
            else descriptor[key] = _;
        }
    }
    if (target) Object.defineProperty(target, contextIn.name, descriptor);
    done = true;
};
var __runInitializers = (this && this.__runInitializers) || function (thisArg, initializers, value) {
    var useValue = arguments.length > 2;
    for (var i = 0; i < initializers.length; i++) {
        value = useValue ? initializers[i].call(thisArg, value) : initializers[i].call(thisArg);
    }
    return useValue ? value : void 0;
};
var Picking;
(function (Picking) {
    var ƒ = FudgeCore;
    var ƒUi = FudgeUserInterface;
    var ƒAid = FudgeAid;
    window.addEventListener("load", start);
    let cmpCamera;
    let viewport;
    let mouse = new ƒ.Vector2();
    let cursor = new ƒAid.Node("Cursor", ƒ.Matrix4x4.SCALING(ƒ.Vector3.ONE(0.05)), new ƒ.Material("Cursor", ƒ.ShaderLit, new ƒ.CoatColored(ƒ.Color.CSS("darkgray"))), new ƒ.MeshSphere("Cursor", 5, 5));
    let Data = (() => {
        let _classSuper = ƒ.Mutable;
        let _red_decorators;
        let _red_initializers = [];
        let _red_extraInitializers = [];
        let _green_decorators;
        let _green_initializers = [];
        let _green_extraInitializers = [];
        let _blue_decorators;
        let _blue_initializers = [];
        let _blue_extraInitializers = [];
        let _yellow_decorators;
        let _yellow_initializers = [];
        let _yellow_extraInitializers = [];
        let _cursor_decorators;
        let _cursor_initializers = [];
        let _cursor_extraInitializers = [];
        return class Data extends _classSuper {
            static {
                const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
                _red_decorators = [ƒ.mutate(Number)];
                _green_decorators = [ƒ.mutate(Number)];
                _blue_decorators = [ƒ.mutate(Number)];
                _yellow_decorators = [ƒ.mutate(Number)];
                _cursor_decorators = [ƒ.mutate(Number)];
                __esDecorate(null, null, _red_decorators, { kind: "field", name: "red", static: false, private: false, access: { has: obj => "red" in obj, get: obj => obj.red, set: (obj, value) => { obj.red = value; } }, metadata: _metadata }, _red_initializers, _red_extraInitializers);
                __esDecorate(null, null, _green_decorators, { kind: "field", name: "green", static: false, private: false, access: { has: obj => "green" in obj, get: obj => obj.green, set: (obj, value) => { obj.green = value; } }, metadata: _metadata }, _green_initializers, _green_extraInitializers);
                __esDecorate(null, null, _blue_decorators, { kind: "field", name: "blue", static: false, private: false, access: { has: obj => "blue" in obj, get: obj => obj.blue, set: (obj, value) => { obj.blue = value; } }, metadata: _metadata }, _blue_initializers, _blue_extraInitializers);
                __esDecorate(null, null, _yellow_decorators, { kind: "field", name: "yellow", static: false, private: false, access: { has: obj => "yellow" in obj, get: obj => obj.yellow, set: (obj, value) => { obj.yellow = value; } }, metadata: _metadata }, _yellow_initializers, _yellow_extraInitializers);
                __esDecorate(null, null, _cursor_decorators, { kind: "field", name: "cursor", static: false, private: false, access: { has: obj => "cursor" in obj, get: obj => obj.cursor, set: (obj, value) => { obj.cursor = value; } }, metadata: _metadata }, _cursor_initializers, _cursor_extraInitializers);
                if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            }
            reduceMutator(_mutator) { }
            constructor() {
                super(...arguments);
                this.red = __runInitializers(this, _red_initializers, 1);
                this.green = (__runInitializers(this, _red_extraInitializers), __runInitializers(this, _green_initializers, 1));
                this.blue = (__runInitializers(this, _green_extraInitializers), __runInitializers(this, _blue_initializers, 1));
                this.yellow = (__runInitializers(this, _blue_extraInitializers), __runInitializers(this, _yellow_initializers, 1));
                this.cursor = (__runInitializers(this, _yellow_extraInitializers), __runInitializers(this, _cursor_initializers, 1));
                __runInitializers(this, _cursor_extraInitializers);
            }
        };
    })();
    let data = new Data();
    let uiController;
    async function start(_event) {
        ƒ.Debug.fudge("Start Picking");
        let domHud = document.querySelector("div#ui");
        const details = ƒUi.Generator.createDetailsFromMutable(data);
        uiController = new ƒUi.Controller(data, details);
        domHud.appendChild(details);
        await FudgeCore.Project.loadResourcesFromHTML();
        let canvas = document.querySelector("canvas");
        canvas.addEventListener("mousemove", setCursorPosition);
        // pick the graph to show
        let graph = await ƒ.Project.getResource("Graph|2021-02-03T16:20:47.935Z|07303");
        graph.appendChild(cursor);
        // setup the viewport
        cmpCamera = new ƒ.ComponentCamera();
        cmpCamera.near = 1;
        cmpCamera.far = 7.3;
        cmpCamera.mtxPivot.translateX(0.3);
        cmpCamera.mtxPivot.translateZ(2.1);
        cmpCamera.mtxPivot.lookAt(ƒ.Vector3.ZERO());
        viewport = new ƒ.Viewport();
        viewport.initialize("Viewport", graph, cmpCamera, canvas);
        viewport.draw();
        ƒ.Loop.addEventListener("loopFrame" /* ƒ.EVENT.LOOP_FRAME */, update);
        ƒ.Loop.start(ƒ.LOOP_MODE.TIME_GAME, 30);
        function update(_event) {
            viewport.draw();
            pick();
        }
    }
    function pick() {
        cursor.getComponent(ƒ.ComponentMesh).activate(false);
        let picks = ƒ.Picker.pickViewport(viewport, mouse);
        cursor.getComponent(ƒ.ComponentMesh).activate(true);
        picks.sort((_a, _b) => _a.zBuffer > _b.zBuffer ? 1 : -1);
        for (let hit of picks) {
            data[hit.node.name] = hit.zBuffer;
        }
        if (picks.length) {
            let pick = picks[0];
            cursor.mtxLocal.translation = pick.posWorld;
            // console.log(pick.normal.toString());
        }
    }
    function setCursorPosition(_event) {
        mouse = new ƒ.Vector2(_event.clientX, _event.clientY);
    }
})(Picking || (Picking = {}));
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiUGlja2luZy5qcyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIlBpY2tpbmcudHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6Ijs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQSxJQUFVLE9BQU8sQ0E0RmhCO0FBNUZELFdBQVUsT0FBTztJQUNmLElBQU8sQ0FBQyxHQUFHLFNBQVMsQ0FBQztJQUNyQixJQUFPLEdBQUcsR0FBRyxrQkFBa0IsQ0FBQztJQUNoQyxJQUFPLElBQUksR0FBRyxRQUFRLENBQUM7SUFFdkIsTUFBTSxDQUFDLGdCQUFnQixDQUFDLE1BQU0sRUFBRSxLQUFLLENBQUMsQ0FBQztJQUN2QyxJQUFJLFNBQTRCLENBQUM7SUFDakMsSUFBSSxRQUFvQixDQUFDO0lBQ3pCLElBQUksS0FBSyxHQUFjLElBQUksQ0FBQyxDQUFDLE9BQU8sRUFBRSxDQUFDO0lBRXZDLElBQUksTUFBTSxHQUFjLElBQUksSUFBSSxDQUFDLElBQUksQ0FDbkMsUUFBUSxFQUNSLENBQUMsQ0FBQyxTQUFTLENBQUMsT0FBTyxDQUFDLENBQUMsQ0FBQyxPQUFPLENBQUMsR0FBRyxDQUFDLElBQUksQ0FBQyxDQUFDLEVBQ3hDLElBQUksQ0FBQyxDQUFDLFFBQVEsQ0FBQyxRQUFRLEVBQUUsQ0FBQyxDQUFDLFNBQVMsRUFBRSxJQUFJLENBQUMsQ0FBQyxXQUFXLENBQUMsQ0FBQyxDQUFDLEtBQUssQ0FBQyxHQUFHLENBQUMsVUFBVSxDQUFDLENBQUMsQ0FBQyxFQUNqRixJQUFJLENBQUMsQ0FBQyxVQUFVLENBQUMsUUFBUSxFQUFFLENBQUMsRUFBRSxDQUFDLENBQUMsQ0FDakMsQ0FBQztRQUVJLElBQUk7MEJBQVMsQ0FBQyxDQUFDLE9BQU87Ozs7Ozs7Ozs7Ozs7Ozs7cUJBQXRCLElBQUssU0FBUSxXQUFTOzs7bUNBQ3pCLENBQUMsQ0FBQyxNQUFNLENBQUMsTUFBTSxDQUFDO3FDQUVoQixDQUFDLENBQUMsTUFBTSxDQUFDLE1BQU0sQ0FBQztvQ0FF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