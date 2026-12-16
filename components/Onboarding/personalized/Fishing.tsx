import { useId } from "react";
import s from "./IslandMotion.module.css";
// Clip the original painted scene into moving layers. The rear arm stays behind the rim.
export function Fishing({ openWater = false }: { openWater?: boolean } = {}) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="680"
      height="348"
      viewBox={openWater ? "1010 729 540 271" : "948 677 615 315"}
      aria-hidden="true"
      className={s.painting}
    >
      <defs>
        <image
          id={uid + "paper"}
          width="1536"
          height="1024"
          href="/onboarding/journey-island-v2.webp"
        />
        <clipPath id={uid + "scene"}>
          <rect x="948" y="677" width="615" height="315" rx="28" />
        </clipPath>
        <clipPath id={uid + "island"}>
          <path d="M0 400H476V885H0Z" />
        </clipPath>
        <clipPath id={uid + "boat"}>
          <path d="M1215 904L1516 911L1500 955L1250 951Z" />
        </clipPath>
        <clipPath id={uid + "body"}>
          <path d="M1311 907L1315 877L1330 855L1389 849L1417 841Q1442 843 1452 905L1446 915Q1417 930 1310 918Z" />
        </clipPath>
        <clipPath id={uid + "face"}>
          <path d="M1287 827C1289 799 1318 783 1357 789Q1370 774 1379 791L1379 799C1399 785 1420 812 1399 821L1392 822Q1404 838 1401 853L1377 863L1352 874Q1327 876 1304 859Q1285 850 1287 827" />
        </clipPath>
        <clipPath id={uid + "paw"}>
          <path d="M1285 876Q1292 865 1303 875L1306 887Q1296 897 1287 890Z" />
        </clipPath>
        <clipPath id={uid + "arm"}>
          <path d="M1395 877Q1404 893 1385 906Q1365 917 1342 909Q1326 907 1329 894Q1331 883 1351 888Q1361 888 1371 876Q1383 866 1395 877" />
        </clipPath>
        <clipPath id={uid + "rim"}>
          <path d="M1211 897L1228 896Q1238 915 1330 921Q1459 933 1520 913L1504 967Q1494 976 1453 973Q1330 980 1249 966Q1217 940 1211 897" />
        </clipPath>
        <clipPath id={uid + "float"}>
          <circle cx="1097" cy="953" r="12" />
        </clipPath>
      </defs>

      <g clipPath={"url(#" + uid + "scene)"}>
        {!openWater && (
          <>
            <use href={"#" + uid + "paper"} x="540" />
            <g
              transform="translate(933 353) scale(.60)"
              clipPath={"url(#" + uid + "island)"}
            >
              <use href={"#" + uid + "paper"} />
            </g>
          </>
        )}
        <g stroke="white" fill="none" strokeLinecap="round">
          <ellipse
            cx="1097"
            cy="960"
            rx="42"
            ry="6"
            strokeWidth="2"
            opacity=".85"
          />
          <ellipse
            className={s.ring}
            cx="1097"
            cy="960"
            rx="56"
            ry="9"
            strokeWidth="2.4"
          />
          <path
            d="M1200 966q34-12 88 4t102 5m-46 5q108 9 183-12"
            strokeWidth="5"
            opacity=".88"
          />
        </g>

        <g className={s.hull}>
          <use href={"#" + uid + "paper"} clipPath={"url(#" + uid + "boat)"} />
          <use href={"#" + uid + "paper"} clipPath={"url(#" + uid + "body)"} />
          <path
            fill="#eca64d"
            d="M1331 885Q1368 895 1393 876L1398 902L1374 917L1332 913Z"
          />
          <g className={s.face}>
            <use
              href={"#" + uid + "paper"}
              clipPath={"url(#" + uid + "face)"}
            />
          </g>
          <g className={s.grip}>
            <g className={s.line}>
              <path
                d="M1175 783L1097 953"
                stroke="#bd955c"
                strokeWidth="1.6"
                opacity=".73"
              />
              <use
                href={"#" + uid + "paper"}
                clipPath={"url(#" + uid + "float)"}
              />
            </g>
            <path
              id={uid + "rod"}
              d="M1175 783Q1267 825 1321 913"
              fill="none"
              stroke="#854516"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              d="M1175 782Q1267 824 1321 912"
              fill="none"
              stroke="#e4a355"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            <use href={"#" + uid + "paper"} clipPath={"url(#" + uid + "paw)"} />
          </g>
          <g className={s.arm}>
            <use href={"#" + uid + "paper"} clipPath={"url(#" + uid + "arm)"} />
          </g>
          <use href={"#" + uid + "paper"} clipPath={"url(#" + uid + "rim)"} />
        </g>
      </g>
    </svg>
  );
}
