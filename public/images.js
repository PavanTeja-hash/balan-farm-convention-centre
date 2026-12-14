/* Venue photographs (Balan Farm Convention Centre). Swap any URL here for a higher resolution original. */
window.IMG = (function () {
  const WM = "https://image.wedmegood.com/resized/1000X/uploads/member/63956/";
  const WW = "https://cdn0.weddingwire.in/vendor/3507/original/1280/jpg/";
  // phones get a 1280px version of the hero photographs; desktop keeps 2400px
  const HD_W = window.innerWidth <= 760 ? 1280 : 2400;
  const PX = (id) => "https://images.pexels.com/photos/" + id + "/pexels-photo-" + id + ".jpeg?auto=compress&cs=tinysrgb&w=" + HD_W;
  return {
    /* HD stock photographs for the hero (Pexels, free to use) until the venue shares HD originals */
    "hd-water-mandap":  PX(33485971),
    "hd-garden-dining": PX(31307956),
    "hd-mandap-night":  PX(34079355),
    "hd-couple-night":  PX(29497170),
    "wm-dining-gold":   WM + "1489013757_1464263219_13124779_1034377649941640_5357650200960976420_n.jpg",
    "wm-hall-day":      WM + "1464263232_13139126_1035369769842428_4418981158371430060_n.jpg",
    "wm-frames":        WM + "1464263231_13103463_1034377389941666_1767365964074020478_n.jpg",
    "wm-hall-drapes":   WM + "1464263231_13103253_1034377323275006_5105417308309219175_n.jpg",
    "wm-fountain":      WM + "1464263230_13102790_1034377253275013_2149524154499146923_n.jpg",
    "wm-seating":       WM + "1464263230_13095956_1034376753275063_1402023000225044928_n.jpg",
    "wm-stage-colour":  WM + "1464263229_13095795_1035369873175751_6920033776993068423_n.jpg",
    "wm-night-lights":  WM + "1464263228_13094267_1045046868874718_4524986223065330527_n.jpg",
    "wm-dining-round":  WM + "1464263228_13092052_1035370349842370_7919145764226811066_n.jpg",
    "wm-arch":          WM + "1464263227_13087808_1034377129941692_1424605086535564685_n.jpg",
    "ww-mandap":        WW + "bal-7.jpeg",
    "ww-marigold":      WW + "bal-1.jpeg",
    "ww-tree-lights":   WW + "13273-818889401527199-5412039947351033087-n_15_63507.jpeg",
    "ww-haldi":         WW + "10420366-782616521821154-2180108727787429137-n_15_63507.jpeg",
    "ww-purple-path":   WW + "10569039-782616928487780-5081334760418632666-n_15_63507.jpeg",
    "ww-red-stage":     WW + "11014999-782615298487943-2629605869426081669-n_15_63507.jpeg",
    "ww-flower-curtain":WW + "11074442-793035037445969-3815954493219654668-n_15_63507.jpeg",
    "ww-chandelier":    WW + "11150278-810928672323272-4762998784038268968-n_15_63507.jpeg",
    "ww-rose-pool":     WW + "11143203-818889661527173-6881251287571708340-n_15_63507.jpeg"
  };
})();
