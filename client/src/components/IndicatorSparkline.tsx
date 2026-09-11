import { LineChart, Line, ResponsiveContainer } from "recharts";

type SparklinePoint = {
  period: string;
  value: string;
};

type IndicatorSparklineProps = {
  data: SparklinePoint[];
  color: string;
};

export default function IndicatorSparkline({ data, color }: IndicatorSparklineProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data}>
        <Line type="monotone" dataKey="value" stroke={color} strokeWidth={1.5} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
